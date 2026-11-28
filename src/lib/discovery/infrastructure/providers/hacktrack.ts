// Adapter for HackTrack EU.

import type { ProviderEvent } from "../../domain/event.ts";
import { classify, cleanDate, cleanText, cleanUrl } from "../../domain/rules.ts";
import type { EventProvider } from "../../application/provider.ts";
import { getJson, listAt, type HttpOptions } from "../http.ts";
import { ONLINE, convert, country, unused } from "./shared.ts";

const HT = "https://hacktrack-eu.vercel.app/api/hackathons?status=upcoming";

// HackTrack publishes days: midnight means "that day", not an hour.
const htDate = (value: unknown) => {
  const date = cleanDate(value);
  return date?.includes("T00:00:00.000Z") ? date.slice(0, 10) : date;
};

export function fromHackTrack(record: Record<string, unknown>): ProviderEvent | null {
  const title = cleanText(record.name, 200);
  const start = htDate(record.date_start);
  const eventUrl = cleanUrl(record.url);
  if (!title || !start || !eventUrl) return null;
  const city = cleanText(record.city, 80);
  const online = city !== null && ONLINE.test(city);
  const topics = Array.isArray(record.topics) ? record.topics.join(" ") : "";
  return {
    ...unused,
    sourceKey: String(record.id ?? eventUrl),
    title,
    description: cleanText(record.notes),
    categories: classify("Hackathons", title, topics),
    start,
    end: htDate(record.date_end),
    timezone: null,
    organizer: null,
    venue: null,
    city: online ? null : city,
    country: online ? null : country(record.country_code),
    format: online ? "online" : null,
    isFree: null,
    registrationUrl: eventUrl,
    eventUrl,
  };
}

// One request per run; the documented limit is 100 per hour, 10 per minute.
export function hackTrack(options: HttpOptions = {}): EventProvider {
  return {
    id: "hacktrack",
    async fetchEvents() {
      const body = await getJson(HT, options);
      return { ...convert(listAt(body, "data", "HackTrack EU"), fromHackTrack), missed: [] };
    },
  };
}
