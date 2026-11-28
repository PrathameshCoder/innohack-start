// Turns what a provider handed over into a feed event with a lasting identity.
import type { DiscoveredEvent, ProviderEvent, SourceId } from "../domain/event.ts";

// A short, stable fingerprint (FNV-1a), safe as a file name.
export function stableId(source: SourceId, key: string): string {
  let hash = BigInt("0xcbf29ce484222325");
  const prime = BigInt("0x100000001b3");
  for (const byte of new TextEncoder().encode(key)) {
    hash = BigInt.asUintN(64, (hash ^ BigInt(byte)) * prime);
  }
  return `${source}-${hash.toString(36)}`;
}

export function toEvent(
  source: SourceId,
  raw: ProviderEvent,
  now: string,
  firstSeen: Map<string, string>,
): DiscoveredEvent {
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
