// Domain rules: clean-up, categories, expiry, duplicates and distance.
import type { Category, DiscoveredEvent } from "./event.ts";

// ---------------------------------------------------------------- text from outside

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

const TAG = /<\/?[a-z!][^<>]*>/gi;

// Plain text only: tags are removed (encoded ones too), entities decoded, control
// characters dropped. The screens show the result as text, never as HTML.
export function cleanText(value: unknown, max = 600): string | null {
  if (typeof value !== "string") return null;
  const text = value
    .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(TAG, " ")
    .replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (all, code: string) => {
      if (code[0] !== "#") return ENTITIES[code.toLowerCase()] ?? all;
      const point = code[1].toLowerCase() === "x" ? parseInt(code.slice(2), 16) : Number(code.slice(1));
      return point > 31 && point < 0x10ffff && point !== 60 && point !== 62 ? String.fromCodePoint(point) : " ";
    })
    .replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e]/g, " ")
    .replace(TAG, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!text) return null;
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

// Only ordinary web addresses, so a link from a provider can never run code.
export function cleanUrl(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 2000) return null;
  try {
    const url = new URL(value.trim());
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------- dates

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

// ---------------------------------------------------------------- categories

const KEYWORDS: [Category, RegExp][] = [
  ["Hackathons", /\bhack(athon|day|\s?night|\s?fest)?s?\b|buildathon/i],
  [
    "AI and machine learning",
    /\bA\.?I\.?\b|artificial intelligence|machine learning|\bLLMs?\b|\bML\b|\bGenAI\b|\bagents?\b/i,
  ],
  ["Pitch competitions", /\bpitch(ing|es)?\b/i],
  ["Demo days", /\bdemo ?(day|night)s?\b/i],
  ["Investor networking", /\binvestors?\b|\bventure capital\b|\bVCs?\b|\bangels?\b|fundrais/i],
  ["Founder networking", /\bfounders?\b|co-?founder/i],
  ["Conferences", /\bconference\b|\bsummit\b|\bcongress\b|\bexpo\b/i],
  ["Workshops", /\bworkshop\b|\bbootcamp\b|\bmasterclass\b|\btraining\b/i],
  ["Innovation challenges", /\bchallenge\b|\bcompetition\b|\bprize\b/i],
  [
    "Technology meetups",
    /\btech(nology)?\b|\bdevelopers?\b|\bcoding\b|\bengineering\b|\bweb3\b|\bsoftware\b|\bdata\b/i,
  ],
  ["Entrepreneurship", /entrepreneur/i],
  ["Startup events", /start-?ups?\b/i],
];

// Simple rules, no AI. What the provider calls the event comes first.
export function classify(main: Category | null, title: string, extra = ""): Category[] {
  const found = KEYWORDS.filter(([, pattern]) => pattern.test(`${title} ${extra}`)).map(([category]) => category);
  const all = [...new Set([...(main ? [main] : []), ...found])];
  return all.length > 0 ? all : ["Other events"];
}

// ---------------------------------------------------------------- duplicates

// Lower case, without accents, punctuation or emoji.
export const plain = (value: string) =>
  value
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

function overlap(a: Set<string>, b: Set<string>): number {
  let shared = 0;
  for (const word of a) if (b.has(word)) shared += 1;
  return shared / (a.size + b.size - shared || 1);
}

const samePlace = (a: DiscoveredEvent, b: DiscoveredEvent) => !a.city || !b.city || plain(a.city) === plain(b.city);

const urls = (e: DiscoveredEvent) =>
  new Set(
    e.listings
      .flatMap((l) => (l.registrationUrl ? [l.registrationUrl] : []))
      .map((u) =>
        u
          .toLowerCase()
          .replace(/^https?:\/\/(www\.)?/, "")
          .replace(/\/?([?#].*)?$/, ""),
      ),
  );

function sameEvent(a: DiscoveredEvent, b: DiscoveredEvent, wordsA: Set<string>, wordsB: Set<string>): boolean {
  const shared = [...urls(a)].some((url) => urls(b).has(url));
  if (shared && overlap(wordsA, wordsB) >= 0.4) return true;
  return samePlace(a, b) && overlap(wordsA, wordsB) >= 0.8;
}

// Fills the gaps of the first event from the second. Neither loses its source.
function merge(kept: DiscoveredEvent, other: DiscoveredEvent): DiscoveredEvent {
  const result: Record<string, unknown> = { ...kept };
  for (const [key, value] of Object.entries(other)) {
    if (result[key] === null) result[key] = value;
  }
  const listings = [...kept.listings];
  for (const listing of other.listings) {
    if (!listings.some((l) => l.source === listing.source && l.eventUrl === listing.eventUrl)) listings.push(listing);
  }
  return {
    ...(result as unknown as DiscoveredEvent),
    categories: [...new Set([...kept.categories, ...other.categories])],
    listings,
    firstSeenAt: kept.firstSeenAt < other.firstSeenAt ? kept.firstSeenAt : other.firstSeenAt,
    approximateLocation: kept.latitude === null ? other.approximateLocation : kept.approximateLocation,
  };
}

// How much a record knows: the richer one is kept as the main one.
const filled = (event: DiscoveredEvent) => Object.values(event).filter((v) => v !== null).length;

// Events are only compared when they start on the same day.
export function deduplicate(events: DiscoveredEvent[]): DiscoveredEvent[] {
  const days = new Map<string, { event: DiscoveredEvent; words: Set<string> }[]>();
  for (const event of [...events].sort((a, b) => filled(b) - filled(a) || a.id.localeCompare(b.id))) {
    const day = dayOf(event.start, event.timezone);
    const list = days.get(day) ?? [];
    days.set(day, list);
    const words = new Set(plain(event.title).split(" ").filter(Boolean));
    const match = list.find((entry) => sameEvent(entry.event, event, entry.words, words));
    if (match) match.event = merge(match.event, event);
    else list.push({ event, words });
  }
  return [...days.values()].flat().map((entry) => entry.event);
}

// ---------------------------------------------------------------- distance

export interface Point {
  latitude: number;
  longitude: number;
}

export function isPoint(latitude: unknown, longitude: unknown): boolean {
  return (
    typeof latitude === "number" &&
    typeof longitude === "number" &&
    Math.abs(latitude) <= 90 &&
    Math.abs(longitude) <= 180 &&
    !(latitude === 0 && longitude === 0)
  );
}

// Great-circle distance in kilometres.
export function distanceKm(a: Point, b: Point): number {
  const rad = (degrees: number) => (degrees * Math.PI) / 180;
  const h =
    Math.sin(rad(b.latitude - a.latitude) / 2) ** 2 +
    Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(rad(b.longitude - a.longitude) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}
