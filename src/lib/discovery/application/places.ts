// The cities that have events, and paging through results.
import type { DiscoveredEvent } from "../domain/event.ts";
import { plain, type Point } from "../domain/rules.ts";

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

export function page<T>(items: T[], number: number, size = 24): T[] {
  return items.slice(0, Math.max(1, number) * size);
}
