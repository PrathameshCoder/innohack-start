// What a person can ask for, and what comes back.
import type { Category, DiscoveredEvent, Format, SourceId } from "../domain/event.ts";
import { plain, type Point } from "../domain/rules.ts";
import type { Place } from "./places.ts";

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

// With a distance chosen around a city, search around it instead of by its name.
// Without a point to measure from, a radius means nothing.
export function resolveQuery(query: Query, places: Place[]): Query {
  const center =
    !query.near && query.city
      ? (places.find((p) => plain(p.city) === plain(query.city ?? "") && p.country === query.country)?.point ?? null)
      : null;
  if (center && (query.radiusKm || query.sort === "distance")) {
    return { ...query, near: center, ...(query.radiusKm ? { city: null, country: null } : {}) };
  }
  return { ...query, radiusKm: query.near ? query.radiusKm : null };
}
