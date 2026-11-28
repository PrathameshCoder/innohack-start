// The read-only overviews published next to the events.
import { CATEGORIES, SOURCES, SOURCE_IDS, type Feed } from "../domain/event.ts";
import { places } from "./places.ts";

function count(values: string[]): Record<string, number> {
  const totals: Record<string, number> = {};
  for (const value of values) totals[value] = (totals[value] ?? 0) + 1;
  return totals;
}

export function summaries({ generatedAt, events, sources }: Feed) {
  return {
    categories: {
      categories: CATEGORIES.map((name) => ({
        name,
        count: events.filter((e) => e.categories.includes(name)).length,
      })),
    },
    locations: { locations: places(events) },
    sources: {
      sources: SOURCE_IDS.map((id) => ({ ...SOURCES[id], ...sources.find((s) => s.source === id), id })),
    },
    stats: {
      generatedAt,
      events: events.length,
      withCoordinates: events.filter((e) => e.latitude !== null).length,
      duplicatesMerged: events.filter((e) => e.listings.length > 1).length,
      byFormat: count(events.map((e) => e.format ?? "unknown")),
      byCountry: count(events.map((e) => e.country ?? "unknown")),
    },
  };
}
