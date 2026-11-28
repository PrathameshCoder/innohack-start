// Use case: gather events from every provider into one feed. A provider that fails
// does not stop the others; its previously saved events stay until they are over.
import { SOURCE_IDS, type DiscoveredEvent, type Feed } from "../domain/event.ts";
import { deduplicate, isUpcoming, plain } from "../domain/rules.ts";
import { toEvent } from "./identity.ts";
import type { EventProvider } from "./provider.ts";
import { statusOf, type Outcome } from "./status.ts";

export interface SyncOptions {
  providers: EventProvider[];
  previous: Feed | null;
  now?: Date;
  log?: (line: string) => void;
}

// A failure stays with its own provider.
async function ask(provider: EventProvider): Promise<Outcome> {
  try {
    return { source: provider.id, result: await provider.fetchEvents(), error: null };
  } catch (error) {
    return { source: provider.id, result: null, error: error instanceof Error ? error.message : String(error) };
  }
}

// Saved events are reused when the provider, or one of its cities, failed.
function savedStandIns(saved: DiscoveredEvent[], { source, result }: Outcome): DiscoveredEvent[] {
  const missed = new Set((result?.missed ?? []).map(plain));
  return saved.filter(
    (event) => event.source === source && (!result || (event.city !== null && missed.has(plain(event.city)))),
  );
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

  const runs = (await Promise.all(providers.map(ask))).map((outcome) => {
    const fresh = (outcome.result?.events ?? []).map((raw) => toEvent(outcome.source, raw, stamp, firstSeen));
    const kept = savedStandIns(saved, outcome);
    const upcoming = [...fresh, ...kept].filter((event) => isUpcoming(event, now.getTime()));
    const counts = { fetched: fresh.length, published: upcoming.length };
    const before = previous?.sources.find((s) => s.source === outcome.source);
    const status = statusOf(outcome, counts, stamp, before);
    log(
      `${outcome.source}: ${status.state}, ${fresh.length} received, ${kept.length} saved reused, ${upcoming.length} upcoming${outcome.error ? ` (${outcome.error})` : ""}`,
    );
    return { status, upcoming };
  });

  const collected = runs.flatMap((run) => run.upcoming);
  const events = deduplicate(collected).sort((a, b) => a.start.localeCompare(b.start) || a.id.localeCompare(b.id));
  log(`feed: ${events.length} events after removing ${collected.length - events.length} duplicates`);
  const sources = runs
    .map((run) => run.status)
    .sort((a, b) => SOURCE_IDS.indexOf(a.source) - SOURCE_IDS.indexOf(b.source));
  return { generatedAt: stamp, sources, events };
}
