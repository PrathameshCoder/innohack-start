// Adapters: each turns one provider's answers into our events. Records that do not
// have a title, a start date and a web page are skipped and counted.
import type { Category, Format, ProviderEvent } from "../domain/event.ts";
import { classify, cleanDate, cleanText, cleanUrl, isPoint } from "../domain/rules.ts";
import type { EventProvider } from "../application/provider.ts";
import { cityFromCode } from "./cities.ts";
import { getJson, isRecord, listAt, wait, type HttpOptions } from "./http.ts";

const number = (value: unknown) => (typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null);
const flag = (value: unknown) => (typeof value === "boolean" ? value : null);
const country = (value: unknown) =>
  typeof value === "string" && /^[A-Za-z]{2}$/.test(value) ? value.toUpperCase() : null;
const ONLINE = /\b(online|virtual(?!\s+reality)|remote|zoom|webinar)\b/i;

// Only what the venue text says. A venue that says nothing about it is a place.
const formatOf = (venue: string): Format =>
  /\bhybrid\b/i.test(venue) ? "hybrid" : ONLINE.test(venue) ? "online" : "in_person";

const unused = {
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

function convert(records: unknown[], one: (record: Record<string, unknown>) => ProviderEvent | null) {
  const events: ProviderEvent[] = [];
  let skipped = 0;
  for (const record of records) {
    const event = isRecord(record) ? one(record) : null;
    if (event) events.push(event);
    else skipped += 1;
  }
  return { events, skipped };
}

// ---------------------------------------------------------------- FounderCal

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

// ---------------------------------------------------------------- Hackalendar

const HC = "https://hackalendar.com/api/events";
const THEMES: Record<string, string> = { ai: "AI", data: "data", web3: "web3" };

export function fromHackalendar(record: Record<string, unknown>): ProviderEvent | null {
  const title = cleanText(record.name, 200);
  const start = cleanDate(record.startAt);
  const eventUrl = cleanUrl(record.url);
  if (!title || !start || !eventUrl) return null;
  const themes = Array.isArray(record.themes) ? record.themes.map((t) => THEMES[String(t)] ?? "").join(" ") : "";
  const mode = record.mode;
  return {
    ...unused,
    sourceKey: String(record.id ?? eventUrl),
    title,
    description: cleanText(record.description),
    categories: classify("Hackathons", title, themes),
    start,
    end: cleanDate(record.endAt),
    timezone: cleanText(record.timezone, 60),
    registrationDeadline: cleanDate(record.registrationDeadline),
    organizer: cleanText(record.organizer, 120),
    venue: cleanText(record.venue, 200),
    city: cleanText(record.cityLabel, 80) ?? cleanText(record.city, 80),
    country: country(record.countryCode),
    format: mode === "in_person" || mode === "online" || mode === "hybrid" ? mode : null,
    isFree: flag(record.isFree),
    prize: cleanText(record.prizePool, 120),
    registrationUrl: cleanUrl(record.registrationUrl),
    eventUrl,
  };
}

export function hackalendar(options: HttpOptions = {}): EventProvider {
  return {
    id: "hackalendar",
    async fetchEvents() {
      const records: unknown[] = [];
      let offset = 0;
      // meta.hasMore and meta.nextOffset, with a hard stop against loops.
      for (let request = 0; request < 50; request += 1) {
        const body = await getJson(`${HC}?limit=200&offset=${offset}`, options);
        records.push(...listAt(body, "data", "Hackalendar"));
        const meta = isRecord(body) && isRecord(body.meta) ? body.meta : null;
        if (!meta?.hasMore || typeof meta.nextOffset !== "number" || meta.nextOffset <= offset) break;
        offset = meta.nextOffset;
      }
      return { ...convert(records, fromHackalendar), missed: [] };
    },
  };
}

// ---------------------------------------------------------------- HackTrack EU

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
