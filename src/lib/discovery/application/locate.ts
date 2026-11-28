// Use case: give a point to events that arrive without one, so distance filters work.
// 1. The middle of other events in the same city (no request).
// 2. Otherwise the geocoder; answers are saved and never asked again.
import type { DiscoveredEvent } from "../domain/event.ts";
import { plain, type Point } from "../domain/rules.ts";
import type { Geocoder } from "./geocoder.ts";
import { places } from "./places.ts";

// null means "asked, and nothing was found".
export type GeoCache = Record<string, Point | null>;

export async function locate(
  events: DiscoveredEvent[],
  cache: GeoCache,
  geocoder: Geocoder,
  maxLookups = 60,
): Promise<{ events: DiscoveredEvent[]; cache: GeoCache; lookups: number }> {
  const key = (city: string, country: string | null) => `${plain(city)}|${country ?? ""}`;
  const known = new Map(places(events).flatMap((p) => (p.point ? [[key(p.city, p.country), p.point] as const] : [])));
  const next: GeoCache = { ...cache };
  let lookups = 0;

  const result: DiscoveredEvent[] = [];
  for (const event of events) {
    if (event.latitude !== null || !event.city || !event.country || event.format === "online") {
      result.push(event);
      continue;
    }
    const id = key(event.city, event.country);
    let point: Point | null | undefined = known.get(id) ?? next[id];
    if (point === undefined && lookups < maxLookups) {
      lookups += 1;
      try {
        point = await geocoder.lookup(event.city, event.country);
        next[id] = point;
      } catch {
        // Try again in a later run.
        point = undefined;
      }
    }
    result.push(point ? { ...event, ...point, approximateLocation: true } : event);
  }
  return { events: result, cache: next, lookups };
}
