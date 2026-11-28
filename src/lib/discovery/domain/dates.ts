// Dates of discovered events: what counts as a date, which day, and when it is over.

import type { DiscoveredEvent } from "./event.ts";

const DAY = /^\d{4}-\d{2}-\d{2}$/;

// Accepts YYYY-MM-DD or a full ISO moment; anything else is not a date.
export function cleanDate(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const parsed = new Date(DAY.test(value) ? `${value}T00:00:00Z` : value);
  if (Number.isNaN(parsed.getTime())) return null;
  if (DAY.test(value)) return parsed.toISOString().startsWith(value) ? value : null;
  return /^\d{4}-\d{2}-\d{2}T/.test(value) ? parsed.toISOString() : null;
}

const zones = new Map<string, Intl.DateTimeFormat | null>();

// The calendar day where the event happens; the written day when no zone is known.
export function dayOf(date: string, timezone: string | null = null): string {
  if (DAY.test(date) || !timezone) return date.slice(0, 10);
  let format = zones.get(timezone);
  if (format === undefined) {
    try {
      format = new Intl.DateTimeFormat("en-CA", {
        timeZone: timezone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      });
    } catch {
      format = null;
    }
    zones.set(timezone, format);
  }
  return format ? format.format(new Date(date)) : date.slice(0, 10);
}

// The moment after which an event is over. A date without an hour counts to the end
// of that day anywhere on earth, so nothing disappears while it is still running.
export function endsAt(event: Pick<DiscoveredEvent, "start" | "end">): number {
  const last = event.end ?? event.start;
  if (DAY.test(last)) return Date.parse(`${last}T00:00:00Z`) + 36 * 3_600_000;
  // A start with no end: keep it for three hours.
  return Date.parse(last) + (event.end ? 0 : 3 * 3_600_000);
}

export const isUpcoming = (event: Pick<DiscoveredEvent, "start" | "end">, now: number) => endsAt(event) > now;
