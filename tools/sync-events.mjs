// Synchronises the event feed and writes it as static files. The pipeline runs this
// after the build, every six hours and on demand (see .github/workflows/pipeline.yml).
// This file only connects the parts; the work is in src/lib/discovery/.
//
//   node tools/sync-events.mjs <folder>        e.g. out/data/events
//
//   EVENT_FEED_PREVIOUS  address or folder of the last published feed, used when a
//                        provider fails and to avoid asking again too soon
//   EVENT_FEED_FORCE=1   fetch even if the last feed is recent
import { canReuse, withoutFinished } from "../src/lib/discovery/application/schedule.ts";
import { synchronise } from "../src/lib/discovery/application/sync.ts";
import { SOURCES } from "../src/lib/discovery/domain/event.ts";
import { loadPrevious, publishFeed } from "../src/lib/discovery/infrastructure/feed-files.ts";
import { addCoordinates } from "../src/lib/discovery/infrastructure/geocode.ts";
import { defaultProviders } from "../src/lib/discovery/infrastructure/providers.ts";

const target = process.argv[2];
if (!target) {
  console.error("Usage: node tools/sync-events.mjs <folder>");
  process.exit(2);
}

const log = (line) => console.log(line);
const now = new Date();
const previous = await loadPrevious(process.env.EVENT_FEED_PREVIOUS || target);

let feed;
let cache = previous.cache;
if (canReuse(previous.feed, now, process.env.EVENT_FEED_FORCE === "1")) {
  log(`The feed from ${previous.feed.generatedAt} is recent: publishing it again without asking the providers.`);
  feed = withoutFinished(previous.feed, now);
} else {
  log(previous.feed ? `Previous feed: ${previous.feed.events.length} events` : "No previous feed.");
  const synced = await synchronise({ providers: defaultProviders(), previous: previous.feed, now, log });
  const located = await addCoordinates(synced.events, previous.cache);
  cache = located.cache;
  log(`places: ${located.lookups} city lookups at OpenStreetMap`);
  feed = { ...synced, events: located.events };
}

await publishFeed(target, feed, cache);

for (const s of feed.sources) {
  if (s.state !== "ok") log(`::warning::${SOURCES[s.source].name}: ${s.note}`);
}
log(`Wrote ${feed.events.length} events to ${target}`);
// Provider trouble never stops a deploy; the page says which source is affected.
