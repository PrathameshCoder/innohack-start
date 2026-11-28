// Use case: gather events from every provider into one feed. A provider that fails
// does not stop the others; its previously saved events stay until they are over.
import {
  SOURCE_IDS,
  type DiscoveredEvent,
  type Feed,
  type ProviderEvent,
  type SourceId,
  type SourceStatus,
} from "../domain/event.ts";
import { deduplicate, isUpcoming, plain } from "../domain/rules.ts";
import type { EventProvider, ProviderResult } from "./provider.ts";

// A short, stable fingerprint (FNV-1a), safe as a file name.
export function stableId(source: SourceId, key: string): string {
  let hash = BigInt("0xcbf29ce484222325");
  const prime = BigInt("0x100000001b3");
  for (const byte of new TextEncoder().encode(key)) {
    hash = BigInt.asUintN(64, (hash ^ BigInt(byte)) * prime);
  }
  return `${source}-${hash.toString(36)}`;
}

function toEvent(source: SourceId, raw: ProviderEvent, now: string, firstSeen: Map<string, string>): DiscoveredEvent {
  const { sourceKey, ...fields } = raw;
  const id = stableId(source, sourceKey);
  return {
    ...fields,
    id,
    source,
    listings: [{ source, eventUrl: raw.eventUrl, registrationUrl: raw.registrationUrl }],
    firstSeenAt: firstSeen.get(id) ?? now,
    syncedAt: now,
  };
}

export interface SyncOptions {
  providers: EventProvider[];
  previous: Feed | null;
  now?: Date;
  log?: (line: string) => void;
}

export async function synchronise({
  providers,
  previous,
  now = new Date(),
  log = () => {},
}: SyncOptions): Promise<Feed> {
  const stamp = now.toISOString();
  const saved = previous?.events ?? [];
  const firstSeen = new Map(saved.map((e) => [e.id, e.firstSeenAt]));

  const results = await Promise.all(
    providers.map(
      async (provider): Promise<{ provider: EventProvider; result: ProviderResult | null; error: string | null }> => {
        try {
          return { provider, result: await provider.fetchEvents(), error: null };
        } catch (error) {
          return { provider, result: null, error: error instanceof Error ? error.message : String(error) };
        }
      },
    ),
  );

  const collected: DiscoveredEvent[] = [];
  const statuses: SourceStatus[] = [];
  for (const { provider, result, error } of results) {
    const fresh = (result?.events ?? []).map((raw) => toEvent(provider.id, raw, stamp, firstSeen));
    const missed = new Set((result?.missed ?? []).map(plain));
    // Saved events are reused when the provider, or one of its cities, failed.
    const kept = saved.filter(
      (event) => event.source === provider.id && (!result || (event.city !== null && missed.has(plain(event.city)))),
    );
    const upcoming = [...fresh, ...kept].filter((event) => isUpcoming(event, now.getTime()));
    collected.push(...upcoming);

    const before = previous?.sources.find((s) => s.source === provider.id);
    const state = !result ? "failed" : missed.size > 0 ? "partial" : "ok";
    statuses.push({
      source: provider.id,
      state,
      fetched: fresh.length,
      published: upcoming.length,
      skipped: result?.skipped ?? 0,
      lastSuccessAt: result ? stamp : (before?.lastSuccessAt ?? null),
      note: !result
        ? `Could not be reached. Showing saved events. ${error}`.slice(0, 300)
        : missed.size > 0
          ? `${missed.size} cities could not be fetched. Showing saved events for them.`
          : null,
    });
    log(
      `${provider.id}: ${state}, ${fresh.length} received, ${kept.length} saved reused, ${upcoming.length} upcoming${error ? ` (${error})` : ""}`,
    );
  }

  const events = deduplicate(collected).sort((a, b) => a.start.localeCompare(b.start) || a.id.localeCompare(b.id));
  log(`feed: ${events.length} events after removing ${collected.length - events.length} duplicates`);
  statuses.sort((a, b) => SOURCE_IDS.indexOf(a.source) - SOURCE_IDS.indexOf(b.source));
  return { generatedAt: stamp, sources: statuses, events };
}
