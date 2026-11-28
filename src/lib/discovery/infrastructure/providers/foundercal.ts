// Adapter for FounderCal.

import type { Category, ProviderEvent } from "../../domain/event.ts";
import { classify, cleanDate, cleanText, cleanUrl, isPoint } from "../../domain/rules.ts";
import type { EventProvider } from "../../application/provider.ts";
import { cityFromCode } from "../cities.ts";
import { getJson, isRecord, listAt, wait, type HttpOptions } from "../http.ts";
import { convert, flag, formatOf, number, unused } from "./shared.ts";

const FC = "https://foundercal.com/api/events.json";
const FC_LIMIT = 200;
const FC_TYPES: Record<string, Category> = {
  hackathon: "Hackathons",
  demo_day: "Demo days",
  pitch: "Pitch competitions",
  workshop: "Workshops",
  conference: "Conferences",
  dinner: "Founder networking",
};

export function fromFounderCal(record: Record<string, unknown>): ProviderEvent | null {
  const title = cleanText(record.title, 200);
  const start = cleanDate(record.start_at);
  const eventUrl = cleanUrl(record.event_url);
  if (!title || !start || !eventUrl) return null;
  const [city, countryCode] = typeof record.city === "string" ? cityFromCode(record.city) : [null, null];
  const venue = cleanText(record.venue, 200);
  const point = isPoint(record.lat, record.lng);
  const format = venue ? formatOf(venue) : null;
  const registrationUrl = cleanUrl(record.register_url);
  return {
    ...unused,
    sourceKey: eventUrl,
    title,
    description: cleanText(record.description),
    categories: classify(FC_TYPES[String(record.type)] ?? null, title),
    start,
    end: cleanDate(record.end_at),
    timezone: cleanText(record.tz, 60),
    organizer: cleanText(record.organizer, 120),
    venue,
    city: format === "online" ? null : city,
    country: format === "online" ? null : countryCode,
    latitude: point ? (record.lat as number) : null,
    longitude: point ? (record.lng as number) : null,
    format,
    isFree: flag(record.is_free),
    priceMin: number(record.price_min),
    priceMax: number(record.price_max),
    currency: cleanText(record.price_currency, 8),
    registrationUrl,
    eventUrl,
  };
}

// One request per city, one after another, with a pause: "fair use applies".
export function founderCal(options: HttpOptions & { pauseMs?: number } = {}): EventProvider {
  const { pauseMs = 1100, sleep = wait } = options;
  return {
    id: "foundercal",
    async fetchEvents() {
      const index = await getJson(FC, options);
      const cities = listAt(index, "valid_cities", "FounderCal").filter(
        (c): c is string => typeof c === "string" && /^[a-z0-9-]+$/.test(c),
      );
      const types = isRecord(index) && Array.isArray(index.valid_types) ? (index.valid_types as string[]) : [];
      const records = new Map<string, unknown>();
      const missed: string[] = [];
      let failures = 0;
      const take = async (city: string, query: string) => {
        await sleep(pauseMs);
        const list = listAt(
          await getJson(`${FC}?city=${city}&limit=${FC_LIMIT}${query}`, options),
          "events",
          "FounderCal",
        );
        for (const record of list) {
          const key = isRecord(record) ? String(record.event_url ?? JSON.stringify(record)) : JSON.stringify(record);
          records.set(key, record);
        }
        return list.length;
      };
      for (const city of cities) {
        try {
          // There is no next page. A full answer is split by type to get the rest.
          if ((await take(city, "")) >= FC_LIMIT) {
            for (const type of types) await take(city, `&type=${encodeURIComponent(type)}`);
          }
          failures = 0;
        } catch {
          missed.push(cityFromCode(city)[0]);
          failures += 1;
          // Several in a row: the service is down, stop asking.
          if (failures >= 5) {
            missed.push(...cities.slice(cities.indexOf(city) + 1).map((c) => cityFromCode(c)[0]));
            break;
          }
        }
      }
      if (records.size === 0 && missed.length > 0) throw new Error("FounderCal could not be reached");
      return { ...convert([...records.values()], fromFounderCal), missed };
    },
  };
}
