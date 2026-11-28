// Use case: find events in the feed. Runs in the browser; nothing about the person,
// not even their position, is sent anywhere.
import type { DiscoveredEvent } from "../domain/event.ts";
import { distanceKm, isUpcoming, type Point } from "../domain/rules.ts";
import { RULES } from "./filters.ts";
import type { Found, Query } from "./query.ts";
import { ORDERS } from "./sorting.ts";

export { page, places, type Place } from "./places.ts";
export { EMPTY_QUERY, RADII, resolveQuery, type Found, type Query, type Sort } from "./query.ts";

function distanceTo(event: DiscoveredEvent, near: Point | null): number | null {
  return near && event.latitude !== null && event.longitude !== null
    ? distanceKm(near, { latitude: event.latitude, longitude: event.longitude })
    : null;
}

export function discover(events: DiscoveredEvent[], query: Query, now: number = Date.now()): Found[] {
  return events
    .filter((event) => isUpcoming(event, now))
    .map((event) => ({ event, distance: distanceTo(event, query.near) }))
    .filter((found) => RULES.every((rule) => rule(found, query)))
    .sort(ORDERS[query.sort]);
}
