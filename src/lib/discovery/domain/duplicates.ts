// Recognising one event listed twice, and joining what the listings know.

import type { DiscoveredEvent } from "./event.ts";
import { dayOf } from "./dates.ts";
import { plain } from "./text.ts";

function overlap(a: Set<string>, b: Set<string>): number {
  let shared = 0;
  for (const word of a) if (b.has(word)) shared += 1;
  return shared / (a.size + b.size - shared || 1);
}

const samePlace = (a: DiscoveredEvent, b: DiscoveredEvent) => !a.city || !b.city || plain(a.city) === plain(b.city);

const urls = (e: DiscoveredEvent) =>
  new Set(
    e.listings
      .flatMap((l) => (l.registrationUrl ? [l.registrationUrl] : []))
      .map((u) =>
        u
          .toLowerCase()
          .replace(/^https?:\/\/(www\.)?/, "")
          .replace(/\/?([?#].*)?$/, ""),
      ),
  );

function sameEvent(a: DiscoveredEvent, b: DiscoveredEvent, wordsA: Set<string>, wordsB: Set<string>): boolean {
  const shared = [...urls(a)].some((url) => urls(b).has(url));
  if (shared && overlap(wordsA, wordsB) >= 0.4) return true;
  return samePlace(a, b) && overlap(wordsA, wordsB) >= 0.8;
}

// Fills the gaps of the first event from the second. Neither loses its source.
function merge(kept: DiscoveredEvent, other: DiscoveredEvent): DiscoveredEvent {
  const result: Record<string, unknown> = { ...kept };
  for (const [key, value] of Object.entries(other)) {
    if (result[key] === null) result[key] = value;
  }
  const listings = [...kept.listings];
  for (const listing of other.listings) {
    if (!listings.some((l) => l.source === listing.source && l.eventUrl === listing.eventUrl)) listings.push(listing);
  }
  return {
    ...(result as unknown as DiscoveredEvent),
    categories: [...new Set([...kept.categories, ...other.categories])],
    listings,
    firstSeenAt: kept.firstSeenAt < other.firstSeenAt ? kept.firstSeenAt : other.firstSeenAt,
    approximateLocation: kept.latitude === null ? other.approximateLocation : kept.approximateLocation,
  };
}

// How much a record knows: the richer one is kept as the main one.
const filled = (event: DiscoveredEvent) => Object.values(event).filter((v) => v !== null).length;

// Events are only compared when they start on the same day.
export function deduplicate(events: DiscoveredEvent[]): DiscoveredEvent[] {
  const days = new Map<string, { event: DiscoveredEvent; words: Set<string> }[]>();
  for (const event of [...events].sort((a, b) => filled(b) - filled(a) || a.id.localeCompare(b.id))) {
    const day = dayOf(event.start, event.timezone);
    const list = days.get(day) ?? [];
    days.set(day, list);
    const words = new Set(plain(event.title).split(" ").filter(Boolean));
    const match = list.find((entry) => sameEvent(entry.event, event, entry.words, words));
    if (match) match.event = merge(match.event, event);
    else list.push({ event, words });
  }
  return [...days.values()].flat().map((entry) => entry.event);
}
