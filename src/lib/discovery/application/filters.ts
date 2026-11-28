// One small rule per filter. To add a filter, add a rule to the list.
import { dayOf, plain } from "../domain/rules.ts";
import type { Found, Query } from "./query.ts";

export type Rule = (found: Found, query: Query) => boolean;

// Online events can skip the place. Without a radius, unknown positions stay.
const inPlace: Rule = ({ event, distance }, query) => {
  if (event.format === "online" && query.includeOnline) return true;
  if (query.country && event.country !== query.country) return false;
  if (query.city && plain(event.city ?? "") !== plain(query.city)) return false;
  return !(query.near && query.radiusKm && (distance === null || distance > query.radiusKm));
};

const inCategory: Rule = ({ event }, query) => !query.category || event.categories.includes(query.category);

const inFormat: Rule = ({ event }, query) => !query.format || event.format === query.format;

const fromSource: Rule = ({ event }, query) => !query.source || event.listings.some((l) => l.source === query.source);

// An unknown price is neither free nor paid.
const atPrice: Rule = ({ event }, query) => !query.price || event.isFree === (query.price === "free");

// An event counts if any of its days falls inside the chosen range.
const inRange: Rule = ({ event }, query) =>
  !(query.from && dayOf(event.end ?? event.start, event.timezone) < query.from) &&
  !(query.to && dayOf(event.start, event.timezone) > query.to);

// Every word has to appear somewhere.
const hasWords: Rule = ({ event }, query) => {
  const words = plain(query.text).split(" ").filter(Boolean);
  if (words.length === 0) return true;
  const haystack = plain(
    [event.title, event.description, event.organizer, event.city, event.venue, event.categories.join(" ")].join(" "),
  );
  return words.every((word) => haystack.includes(word));
};

// The cheapest rules come first, the text search last.
export const RULES: Rule[] = [inPlace, inCategory, inFormat, fromSource, atPrice, inRange, hasWords];
