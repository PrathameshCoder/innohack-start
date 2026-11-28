// Finds a point for cities that arrive without one, so distance filters can work.
// 1. The middle of other events in the same city (no request).
// 2. Otherwise OpenStreetMap's Nominatim, one request a second, answers saved and
//    never asked again. https://operations.osmfoundation.org/policies/nominatim/
import type { DiscoveredEvent } from "../domain/event.ts";
import { isPoint, plain, type Point } from "../domain/rules.ts";
import { places } from "../application/discover.ts";
import { getJson, wait, type HttpOptions } from "./http.ts";

// null means "asked, and nothing was found".
export type GeoCache = Record<string, Point | null>;

export async function addCoordinates(
  events: DiscoveredEvent[],
  cache: GeoCache,
  options: HttpOptions & { maxLookups?: number } = {},
): Promise<{ events: DiscoveredEvent[]; cache: GeoCache; lookups: number }> {
  const { maxLookups = 60, sleep = wait } = options;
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
        await sleep(1100);
        const query = new URLSearchParams({
          city: event.city,
          countrycodes: event.country.toLowerCase(),
          format: "jsonv2",
          limit: "1",
        });
        const answer = await getJson(`https://nominatim.openstreetmap.org/search?${query}`, { ...options, retries: 1 });
        const first = Array.isArray(answer) ? (answer[0] as { lat?: string; lon?: string } | undefined) : undefined;
        const latitude = Number(first?.lat);
        const longitude = Number(first?.lon);
        point = first && isPoint(latitude, longitude) ? { latitude, longitude } : null;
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
