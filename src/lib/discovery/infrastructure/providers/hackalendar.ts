// Adapter for Hackalendar.

import type { ProviderEvent } from "../../domain/event.ts";
import { classify, cleanDate, cleanText, cleanUrl } from "../../domain/rules.ts";
import type { EventProvider } from "../../application/provider.ts";
import { getJson, isRecord, listAt, type HttpOptions } from "../http.ts";
import { convert, country, flag, unused } from "./shared.ts";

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
