// When the providers have to be asked again.
import type { Feed } from "../domain/event.ts";
import { isUpcoming } from "../domain/rules.ts";

// Providers are asked at most about this often.
export const FRESH_FOR_MS = 5 * 3_600_000;

// A recent, complete feed is published again, unless someone insists.
export function canReuse(previous: Feed | null, now: Date, force: boolean): previous is Feed {
  if (!previous || force) return false;
  const age = now.getTime() - Date.parse(previous.generatedAt);
  return age < FRESH_FOR_MS && previous.sources.every((s) => s.state === "ok");
}

export const withoutFinished = (feed: Feed, now: Date): Feed => ({
  ...feed,
  events: feed.events.filter((event) => isUpcoming(event, now.getTime())),
});
