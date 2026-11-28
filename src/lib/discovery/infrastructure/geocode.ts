// City lookup wired to the geocoder in use.
import { locate, type GeoCache } from "../application/locate.ts";
import type { DiscoveredEvent } from "../domain/event.ts";
import type { HttpOptions } from "./http.ts";
import { nominatim } from "./nominatim.ts";

export type { GeoCache };

export function addCoordinates(
  events: DiscoveredEvent[],
  cache: GeoCache,
  options: HttpOptions & { maxLookups?: number } = {},
) {
  return locate(events, cache, nominatim(options), options.maxLookups);
}
