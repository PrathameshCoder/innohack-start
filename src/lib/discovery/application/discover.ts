// Use case: find events in the feed. Runs in the browser; nothing about the person,
// not even their position, is sent anywhere.
import type { Category, DiscoveredEvent, Format, SourceId } from "../domain/event.ts";
import { dayOf, distanceKm, isUpcoming, plain, type Point } from "../domain/rules.ts";

export const RADII = [25, 50, 100, 200, 500] as const;
export type Sort = "date" | "distance" | "added" | "deadline";

export interface Query {
  text: string;
  category: Category | null;
  country: string | null;
  city: string | null;
  near: Point | null;
  radiusKm: number | null;
  includeOnline: boolean; // online events whatever the place
  from: string | null; // YYYY-MM-DD
  to: string | null;
  price: "free" | "paid" | null;
  format: Format | null;
  source: SourceId | null;
  sort: Sort;
}

export const EMPTY_QUERY: Query = {
  text: "",
  category: null,
  country: null,
  city: null,
  near: null,
  radiusKm: null,
  includeOnline: true,
  from: null,
  to: null,
  price: null,
  format: null,
  source: null,
  sort: "date",
};

export interface Found {
  event: DiscoveredEvent;
  distance: number | null; // kilometres from the chosen point
}

export function discover(events: DiscoveredEvent[], query: Query, now: number = Date.now()): Found[] {
  const words = plain(query.text).split(" ").filter(Boolean);
  const found: Found[] = [];
  for (const event of events) {
    if (!isUpcoming(event, now)) continue;
    const distance =
      query.near && event.latitude !== null && event.longitude !== null
        ? distanceKm(query.near, { latitude: event.latitude, longitude: event.longitude })
        : null;

    // Place: online events can skip it. Without a radius, unknown positions stay.
    const online = event.format === "online";
    if (!(online && query.includeOnline)) {
      if (query.country && event.country !== query.country) continue;
      if (query.city && plain(event.city ?? "") !== plain(query.city)) continue;
      if (query.near && query.radiusKm && (distance === null || distance > query.radiusKm)) continue;
    }
    if (query.category && !event.categories.includes(query.category)) continue;
    if (query.format && event.format !== query.format) continue;
    if (query.source && !event.listings.some((l) => l.source === query.source)) continue;
    if (query.price === "free" && event.isFree !== true) continue;
    if (query.price === "paid" && event.isFree !== false) continue;
    // An event counts if any of its days falls inside the chosen range.
    if (query.from && dayOf(event.end ?? event.start, event.timezone) < query.from) continue;
    if (query.to && dayOf(event.start, event.timezone) > query.to) continue;
    if (words.length > 0) {
      const haystack = plain(
        [event.title, event.description, event.organizer, event.city, event.venue, event.categories.join(" ")].join(
          " ",
        ),
      );
      if (!words.every((word) => haystack.includes(word))) continue;
    }
    found.push({ event, distance });
  }

  const byDate = (a: Found, b: Found) => a.event.start.localeCompare(b.event.start);
  // Unknown values go last.
  const last = "￿";
  const compare: Record<Sort, (a: Found, b: Found) => number> = {
    date: byDate,
    distance: (a, b) => (a.distance ?? Infinity) - (b.distance ?? Infinity) || byDate(a, b),
    added: (a, b) => b.event.firstSeenAt.localeCompare(a.event.firstSeenAt) || byDate(a, b),
    deadline: (a, b) =>
      (a.event.registrationDeadline ?? last).localeCompare(b.event.registrationDeadline ?? last) || byDate(a, b),
  };
  return found.sort(compare[query.sort]);
}

export function page<T>(items: T[], number: number, size = 24): T[] {
  return items.slice(0, Math.max(1, number) * size);
}

export interface Place {
  city: string;
  country: string | null;
  count: number;
  point: Point | null; // the middle of that city's events
}

export function places(events: DiscoveredEvent[]): Place[] {
  const groups = new Map<string, { city: string; country: string | null; count: number; points: Point[] }>();
  for (const event of events) {
    if (!event.city) continue;
    const key = `${plain(event.city)}|${event.country ?? ""}`;
    const group = groups.get(key) ?? { city: event.city, country: event.country, count: 0, points: [] };
    groups.set(key, group);
    group.count += 1;
    if (event.latitude !== null && event.longitude !== null) {
      group.points.push({ latitude: event.latitude, longitude: event.longitude });
    }
  }
  const middle = (values: number[]) => values.sort((a, b) => a - b)[Math.floor(values.length / 2)];
  return [...groups.values()]
    .map(({ city, country, count, points }) => ({
      city,
      country,
      count,
      point:
        points.length > 0
          ? { latitude: middle(points.map((p) => p.latitude)), longitude: middle(points.map((p) => p.longitude)) }
          : null,
    }))
    .sort((a, b) => a.city.localeCompare(b.city));
}
