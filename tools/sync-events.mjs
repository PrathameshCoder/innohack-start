// Synchronises the event feed and writes it as static files. The pipeline runs this
// after the build, every six hours and on demand (see .github/workflows/pipeline.yml).
//
//   node tools/sync-events.mjs <folder>        e.g. out/data/events
//
//   EVENT_FEED_PREVIOUS  address or folder of the last published feed, used when a
//                        provider fails and to avoid asking again too soon
//   EVENT_FEED_FORCE=1   fetch even if the last feed is recent
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { synchronise } from "../src/lib/discovery/application/sync.ts";
import { places } from "../src/lib/discovery/application/discover.ts";
import { CATEGORIES, SOURCES, SOURCE_IDS } from "../src/lib/discovery/domain/event.ts";
import { isUpcoming } from "../src/lib/discovery/domain/rules.ts";
import { addCoordinates } from "../src/lib/discovery/infrastructure/geocode.ts";
import { getJson } from "../src/lib/discovery/infrastructure/http.ts";
import { founderCal, hackTrack, hackalendar } from "../src/lib/discovery/infrastructure/providers.ts";

// Providers are asked at most about this often.
const FRESH_FOR_MS = 5 * 3_600_000;

const target = process.argv[2];
if (!target) {
  console.error("Usage: node tools/sync-events.mjs <folder>");
  process.exit(2);
}

async function load(name) {
  const from = process.env.EVENT_FEED_PREVIOUS || target;
  try {
    if (/^https?:\/\//.test(from)) return await getJson(`${from.replace(/\/$/, "")}/${name}`, { retries: 1 });
    return JSON.parse(await readFile(join(from, name), "utf8"));
  } catch {
    return null;
  }
}

const loaded = await load("events.json");
const previous = loaded && Array.isArray(loaded.events) && Array.isArray(loaded.sources) ? loaded : null;
const savedCache = (await load("geocache.json")) ?? {};
const now = new Date();
const log = (line) => console.log(line);

let feed;
let cache = savedCache;
const recent = previous && now - Date.parse(previous.generatedAt) < FRESH_FOR_MS;
if (recent && process.env.EVENT_FEED_FORCE !== "1" && previous.sources.every((s) => s.state === "ok")) {
  log(`The feed from ${previous.generatedAt} is recent: publishing it again without asking the providers.`);
  feed = { ...previous, events: previous.events.filter((e) => isUpcoming(e, now.getTime())) };
} else {
  log(previous ? `Previous feed: ${previous.events.length} events` : "No previous feed.");
  // To add a provider, implement EventProvider and list it here.
  const synced = await synchronise({ providers: [founderCal(), hackalendar(), hackTrack()], previous, now, log });
  const located = await addCoordinates(synced.events, savedCache);
  cache = located.cache;
  log(`places: ${located.lookups} city lookups at OpenStreetMap`);
  feed = { ...synced, events: located.events };
}

const write = (name, value) => writeFile(join(target, name), JSON.stringify(value));
await mkdir(join(target, "event"), { recursive: true });
const count = (values) => values.reduce((totals, value) => ({ ...totals, [value]: (totals[value] ?? 0) + 1 }), {});

// The read-only "API": plain files, one address each.
await write("events.json", feed);
await write("categories.json", {
  categories: CATEGORIES.map((name) => ({
    name,
    count: feed.events.filter((e) => e.categories.includes(name)).length,
  })),
});
await write("locations.json", { locations: places(feed.events) });
await write("sources.json", {
  sources: SOURCE_IDS.map((id) => ({ ...SOURCES[id], ...feed.sources.find((s) => s.source === id), id })),
});
await write("stats.json", {
  generatedAt: feed.generatedAt,
  events: feed.events.length,
  withCoordinates: feed.events.filter((e) => e.latitude !== null).length,
  duplicatesMerged: feed.events.filter((e) => e.listings.length > 1).length,
  byFormat: count(feed.events.map((e) => e.format ?? "unknown")),
  byCountry: count(feed.events.map((e) => e.country ?? "unknown")),
});
await write("geocache.json", cache);
for (const event of feed.events) await write(join("event", `${event.id}.json`), event);

for (const s of feed.sources) {
  if (s.state !== "ok") console.log(`::warning::${SOURCES[s.source].name}: ${s.note}`);
}
console.log(`Wrote ${feed.events.length} events to ${target}`);
// Provider trouble never stops a deploy; the page says which source is affected.
