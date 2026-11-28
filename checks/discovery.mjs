// Check: the rules behind "Discover Events": clean-up, categories, expiry,
// duplicates, distance and the filters. The events here are made up for testing.
import { fileURLToPath } from "node:url";
import { EMPTY_QUERY, discover, page, places, resolveQuery } from "../src/lib/discovery/application/discover.ts";
import { canReuse } from "../src/lib/discovery/application/schedule.ts";
import { summaries } from "../src/lib/discovery/application/summaries.ts";
import {
  classify,
  cleanDate,
  cleanText,
  cleanUrl,
  dayOf,
  deduplicate,
  distanceKm,
  isPoint,
  isUpcoming,
} from "../src/lib/discovery/domain/rules.ts";
import { formatPlace, formatPrice, formatWhen } from "../src/lib/discovery/presentation/format.ts";

const NOW = Date.parse("2026-11-28T12:00:00Z");
const NUREMBERG = { latitude: 49.4521, longitude: 11.0767 };
const MUNICH = { latitude: 48.1372, longitude: 11.5756 };
const BERLIN = { latitude: 52.52, longitude: 13.405 };

export function madeUpEvent(id, changes = {}) {
  const url = `https://events.start-hub.invalid/${id}`;
  const source = changes.source ?? "foundercal";
  return {
    id,
    title: `Made-up event ${id}`,
    description: null,
    categories: ["Other events"],
    start: "2026-12-05T17:00:00.000Z",
    end: null,
    timezone: "Europe/Berlin",
    registrationDeadline: null,
    organizer: null,
    venue: null,
    city: null,
    country: null,
    latitude: null,
    longitude: null,
    approximateLocation: false,
    format: null,
    isFree: null,
    priceMin: null,
    priceMax: null,
    currency: null,
    prize: null,
    image: null,
    registrationUrl: url,
    eventUrl: url,
    source,
    listings: [{ source, eventUrl: url, registrationUrl: changes.registrationUrl ?? url }],
    firstSeenAt: "2026-11-01T00:00:00.000Z",
    syncedAt: "2026-11-28T00:00:00.000Z",
    ...changes,
  };
}

const EVENTS = [
  madeUpEvent("nue", {
    title: "Gründer Treffen Nürnberg",
    city: "Nuremberg",
    country: "DE",
    ...NUREMBERG,
    format: "in_person",
    isFree: true,
    start: "2026-12-10T17:00:00.000Z",
  }),
  madeUpEvent("muc", {
    city: "Munich",
    country: "DE",
    ...MUNICH,
    format: "in_person",
    isFree: false,
    categories: ["Hackathons"],
    start: "2026-12-01",
    end: "2026-12-03",
    registrationDeadline: "2026-11-30",
    source: "hackalendar",
  }),
  madeUpEvent("web", {
    format: "online",
    isFree: true,
    start: "2026-12-02T10:00:00.000Z",
    registrationDeadline: "2026-11-29",
    firstSeenAt: "2026-11-27T00:00:00.000Z",
  }),
  madeUpEvent("unknown", { city: "Fürth", country: "DE", start: "2026-12-04" }),
  madeUpEvent("over", { start: "2026-11-20", end: "2026-11-21" }),
];

export function discoveryCheck(tools = {}) {
  const text = tools.cleanText ?? cleanText;
  const find = tools.discover ?? discover;
  const dedupe = tools.deduplicate ?? deduplicate;
  const problems = [];
  let total = 0;
  let passed = 0;
  const expect = (name, ok) => {
    total += 1;
    if (ok) passed += 1;
    else problems.push(name);
  };

  // ---- clean-up of outside text
  expect("tags should be removed", text("<p>Join <b>us</b></p>") === "Join us");
  expect("scripts should be removed", text("Hi<script>alert(1)</script> there") === "Hi there");
  expect("encoded tags should be removed too", text("&lt;img src=x onerror=a()&gt;Hello") === "Hello");
  expect("entities should be decoded", text("Q&amp;A &#8211; today") === "Q&A – today");
  expect("a less-than sign should stay", text("Teams < 5 people") === "Teams < 5 people");
  expect("hidden direction characters should go", text("abc‮def") === "abc def");
  expect("empty text should stay unknown", text("  <br> ") === null && text(42) === null);
  expect("long text should be shortened", text("a".repeat(900)).length === 600);
  expect("a web link should be kept", cleanUrl("https://events.start-hub.invalid/a") !== null);
  expect(
    "code instead of a link must be refused",
    cleanUrl("javascript:alert(1)") === null && cleanUrl("data:text/html,x") === null && cleanUrl("soon") === null,
  );

  // ---- dates
  expect("a day should stay a day", cleanDate("2026-12-01") === "2026-12-01");
  expect("a moment should be normalised", cleanDate("2026-12-01T18:00:00+01:00") === "2026-12-01T17:00:00.000Z");
  expect("an impossible day must be refused", cleanDate("2026-02-30") === null && cleanDate("next week") === null);
  expect("the day follows the event's time zone", dayOf("2026-12-01T23:30:00.000Z", "Europe/Berlin") === "2026-12-02");
  expect("an odd time zone should not break the day", dayOf("2026-12-01T23:30:00.000Z", "Moon/Base") === "2026-12-01");
  expect("a finished event is not upcoming", !isUpcoming({ start: "2026-11-27", end: null }, NOW));
  expect("an event running today stays", isUpcoming({ start: "2026-11-26", end: "2026-11-28" }, NOW));
  expect(
    "a started event without an end stays for a while",
    isUpcoming({ start: "2026-11-28T11:00:00.000Z", end: null }, NOW) &&
      !isUpcoming({ start: "2026-11-28T06:00:00.000Z", end: null }, NOW),
  );

  // ---- categories
  const both = classify("Hackathons", "AI Hackathon for founders");
  expect("the provider's kind should come first", both[0] === "Hackathons");
  expect("keywords should add categories", both.includes("AI and machine learning"));
  expect("an unclear title is other", classify(null, "Tuesday run club").join() === "Other events");
  expect(
    "a word containing 'ai' is not AI",
    !classify(null, "Air show in Thailand").includes("AI and machine learning"),
  );
  expect("a demo day should be found", classify(null, "Spring Demo Day").includes("Demo days"));

  // ---- duplicates
  const first = madeUpEvent("a", { title: "Climate Hack Berlin", city: "Berlin", country: "DE", ...BERLIN });
  const again = madeUpEvent("b", {
    title: "Climate Hack — Berlin!",
    city: "Berlin",
    prize: "1000 EUR",
    source: "hacktrack",
    start: "2026-12-05",
  });
  const merged = dedupe([first, again]);
  expect("the same event from two providers should appear once", merged.length === 1);
  expect(
    "both sources should be kept",
    merged[0]?.listings
      .map((l) => l.source)
      .sort()
      .join() === "foundercal,hacktrack",
  );
  expect("gaps should be filled from the second", merged[0]?.prize === "1000 EUR" && merged[0]?.latitude !== null);
  expect("another day is another event", dedupe([first, { ...again, start: "2026-12-12" }]).length === 2);
  expect("another city is another event", dedupe([first, { ...again, city: "Hamburg" }]).length === 2);
  expect(
    "another title is another event",
    dedupe([first, { ...again, title: "Fintech Breakfast Berlin" }]).length === 2,
  );
  const link = "https://signup.start-hub.invalid/x";
  const shared = dedupe([
    madeUpEvent("c", { title: "Robotics Weekend Hack", registrationUrl: link }),
    madeUpEvent("d", { title: "Robotics Hack", registrationUrl: `${link}/?ref=y`, source: "hacktrack" }),
  ]);
  expect("one sign-up page and a similar title is one event", shared.length === 1);

  // ---- distance
  const km = distanceKm(NUREMBERG, MUNICH);
  expect("Nuremberg to Munich is about 150 km", km > 145 && km < 156);
  expect("no distance to the same point", distanceKm(BERLIN, BERLIN) === 0);
  expect("an impossible point is refused", !isPoint(120, 10) && !isPoint(0, 0) && !isPoint("49", "11"));

  // ---- filters
  const ids = (changes) =>
    find(EVENTS, { ...EMPTY_QUERY, ...changes }, NOW)
      .map((f) => f.event.id)
      .join();
  expect("by default: all upcoming, soonest first", ids({}) === "muc,web,unknown,nue");
  expect("50 km keeps near and online events", ids({ near: NUREMBERG, radiusKm: 50 }) === "web,nue");
  expect("200 km reaches Munich", ids({ near: NUREMBERG, radiusKm: 200 }) === "muc,web,nue");
  expect("online events can be left out", ids({ near: NUREMBERG, radiusKm: 50, includeOnline: false }) === "nue");
  expect(
    "without a radius, unknown positions stay",
    ids({ near: NUREMBERG, sort: "distance" }) === "nue,muc,web,unknown",
  );
  expect("a country filter", ids({ country: "DE", includeOnline: false }) === "muc,unknown,nue");
  expect("a city filter ignores accents", ids({ city: "Furth", includeOnline: false }) === "unknown");
  expect("free only", ids({ price: "free" }) === "web,nue");
  expect("paid only", ids({ price: "paid" }) === "muc");
  expect("a format filter", ids({ format: "online" }) === "web");
  expect("a source filter", ids({ source: "hackalendar" }) === "muc");
  expect("a category filter", ids({ category: "Hackathons" }) === "muc");
  expect("a range includes events already running in it", ids({ from: "2026-12-03", to: "2026-12-03" }) === "muc");
  expect("keywords ignore case and accents", ids({ text: "grunder NURNBERG" }) === "nue");
  expect("every keyword must match", ids({ text: "grunder munich" }) === "");
  expect("nearest registration deadline first", ids({ sort: "deadline" }) === "web,muc,unknown,nue");
  expect("recently added first", ids({ sort: "added" }).startsWith("web,"));
  expect("pages show a part at a time", page([1, 2, 3], 1, 2).join() === "1,2" && page([1, 2, 3], 2, 2).length === 3);
  const found = places(EVENTS);
  expect(
    "places list cities with their position",
    found.find((p) => p.city === "Munich")?.point?.latitude === MUNICH.latitude &&
      found.find((p) => p.city === "Fürth")?.point === null,
  );

  // ---- searching around a chosen city
  const around = resolveQuery({ ...EMPTY_QUERY, city: "Munich", country: "DE", radiusKm: 200 }, found);
  expect(
    "a distance around a city searches around it, not by name",
    around.near?.latitude === MUNICH.latitude && around.city === null && around.country === null,
  );
  expect(
    "a distance without any point is ignored",
    resolveQuery({ ...EMPTY_QUERY, radiusKm: 50 }, found).radiusKm === null,
  );

  // ---- when to ask the sources again
  const run = (state) => ({ generatedAt: "2026-11-28T09:00:00.000Z", sources: [{ state }], events: [] });
  expect("a recent complete feed is reused", canReuse(run("ok"), new Date(NOW), false));
  expect("an old feed is not", !canReuse(run("ok"), new Date("2026-11-28T15:00:00Z"), false));
  expect("a feed with a failed source is not", !canReuse(run("failed"), new Date(NOW), false));
  expect("insisting asks again", !canReuse(run("ok"), new Date(NOW), true));
  expect("without a feed there is nothing to reuse", !canReuse(null, new Date(NOW), false));
  const totals = summaries({ generatedAt: "", sources: [], events: EVENTS });
  expect(
    "the overviews count the events",
    totals.stats.events === EVENTS.length && totals.sources.sources.length === 3 && totals.stats.byCountry.DE === 3,
  );

  // ---- wording
  expect("free should read Free", formatPrice(EVENTS[0]) === "Free");
  expect(
    "a price should show its currency",
    formatPrice({ isFree: false, priceMin: 10, priceMax: 25, currency: "EUR" }) === "EUR 10–25",
  );
  expect(
    "an unknown price must not be guessed",
    formatPrice({ isFree: null, priceMin: null, priceMax: null, currency: null }) === "Price not given",
  );
  expect(
    "times are shown in the event's zone",
    formatWhen({ start: "2026-12-05T17:00:00.000Z", end: null, timezone: "Europe/Berlin" }).includes("18:00"),
  );
  expect(
    "a day without an hour shows no hour",
    !formatWhen({ start: "2026-12-05", end: null, timezone: null }).includes(":"),
  );
  expect(
    "an unknown place is said to be unknown",
    formatPlace({ venue: null, city: null, country: null, format: null }) === "Place not given",
  );

  return { total, passed, problems };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const result = discoveryCheck();
  console.log(`Event discovery: ${result.passed} of ${result.total} rule checks correct`);
  for (const p of result.problems) console.log(`  WRONG  ${p}`);
  process.exit(result.problems.length === 0 ? 0 : 1);
}
