// Where the feed is kept: plain files, published next to the app. Each file is also
// one read-only address (see DISCOVERY.md).
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { GeoCache } from "../application/locate.ts";
import { summaries } from "../application/summaries.ts";
import type { Feed } from "../domain/event.ts";
import { getJson, isRecord } from "./http.ts";

// from: a folder, or the web address of a published feed. null when it is not there.
async function read(from: string, name: string): Promise<unknown> {
  try {
    if (/^https?:\/\//.test(from)) return await getJson(`${from.replace(/\/$/, "")}/${name}`, { retries: 1 });
    return JSON.parse(await readFile(join(from, name), "utf8"));
  } catch {
    return null;
  }
}

export async function loadPrevious(from: string): Promise<{ feed: Feed | null; cache: GeoCache }> {
  const loaded = await read(from, "events.json");
  const cache = await read(from, "geocache.json");
  const usable = isRecord(loaded) && Array.isArray(loaded.events) && Array.isArray(loaded.sources);
  return { feed: usable ? (loaded as unknown as Feed) : null, cache: isRecord(cache) ? (cache as GeoCache) : {} };
}

export async function publishFeed(folder: string, feed: Feed, cache: GeoCache): Promise<void> {
  const write = (name: string, value: unknown) => writeFile(join(folder, name), JSON.stringify(value));
  await mkdir(join(folder, "event"), { recursive: true });
  await write("events.json", feed);
  for (const [name, value] of Object.entries(summaries(feed))) await write(`${name}.json`, value);
  await write("geocache.json", cache);
  for (const event of feed.events) await write(join("event", `${event.id}.json`), event);
}
