// What the adapters have in common. Records that cannot be used are skipped and counted.

import type { Format, ProviderEvent } from "../../domain/event.ts";
import { isRecord } from "../http.ts";

export const number = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null;
export const flag = (value: unknown) => (typeof value === "boolean" ? value : null);
export const country = (value: unknown) =>
  typeof value === "string" && /^[A-Za-z]{2}$/.test(value) ? value.toUpperCase() : null;
export const ONLINE = /\b(online|virtual(?!\s+reality)|remote|zoom|webinar)\b/i;

// Only what the venue text says. A venue that says nothing about it is a place.
export const formatOf = (venue: string): Format =>
  /\bhybrid\b/i.test(venue) ? "hybrid" : ONLINE.test(venue) ? "online" : "in_person";

export const unused = {
  registrationDeadline: null,
  prize: null,
  image: null,
  latitude: null,
  longitude: null,
  approximateLocation: false,
  priceMin: null,
  priceMax: null,
  currency: null,
};

export function convert(records: unknown[], one: (record: Record<string, unknown>) => ProviderEvent | null) {
  const events: ProviderEvent[] = [];
  let skipped = 0;
  for (const record of records) {
    const event = isRecord(record) ? one(record) : null;
    if (event) events.push(event);
    else skipped += 1;
  }
  return { events, skipped };
}
