// Reads the published feed. In development, where nothing has been synchronised,
// it reads the feed of the live site.
import type { Feed } from "../domain/event.ts";

const LIVE = "https://prathameshcoder.github.io/innohack-start/data/events/events.json";

export function feedAddress(basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? ""): string {
  return (
    process.env.NEXT_PUBLIC_EVENT_FEED_URL ||
    (process.env.NODE_ENV === "development" ? LIVE : `${basePath}/data/events/events.json`)
  );
}

export async function loadFeed(signal?: AbortSignal): Promise<Feed> {
  const response = await fetch(feedAddress(), { signal, cache: "no-cache" });
  if (response.status === 404) throw new Error("The event list has not been published yet.");
  if (!response.ok) throw new Error(`The event list could not be loaded (${response.status}).`);
  const feed = (await response.json()) as Feed;
  if (!Array.isArray(feed?.events) || !Array.isArray(feed.sources)) {
    throw new Error("The event list is damaged.");
  }
  return feed;
}
