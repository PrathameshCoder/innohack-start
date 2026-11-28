// Check: the three provider adapters and the synchronisation, against made-up answers
// shaped like the real ones. No network is used.
import { fileURLToPath } from "node:url";
import { synchronise } from "../src/lib/discovery/application/sync.ts";
import { addCoordinates } from "../src/lib/discovery/infrastructure/geocode.ts";
import { getJson } from "../src/lib/discovery/infrastructure/http.ts";
import { founderCal, hackTrack, hackalendar } from "../src/lib/discovery/infrastructure/providers.ts";
import { madeUpEvent } from "./discovery.mjs";

const NOW = new Date("2026-11-28T12:00:00Z");
const url = (name) => `https://events.start-hub.invalid/${name}`;
const reply = (body, status = 200, headers = {}) => new Response(JSON.stringify(body), { status, headers });

// answers: (address) => Response
function web(answers) {
  const asked = [];
  const pauses = [];
  const options = {
    fetcher: async (address, init) => {
      asked.push({ address, headers: init.headers });
      return answers(address, asked.length);
    },
    sleep: async (ms) => {
      pauses.push(ms);
    },
  };
  return { asked, pauses, options };
}

const fcRecord = (name, more = {}) => ({
  title: `Made-up ${name}`,
  type: "meetup",
  city: "berlin",
  start_at: "2026-12-05T17:00:00Z",
  end_at: null,
  tz: "Europe/Berlin",
  venue: null,
  lat: null,
  lng: null,
  is_free: true,
  price_min: null,
  price_max: null,
  price_currency: null,
  organizer: "Made-up club",
  event_url: url(name),
  register_url: url(`${name}/join`),
  description: "<p>Made-up <b>text</b></p>",
  ...more,
});

const founderCalWeb = () =>
  web((address) => {
    if (!address.includes("?")) return reply({ valid_cities: ["berlin", "munich"], valid_types: ["pitch", "dinner"] });
    if (address.includes("city=munich")) return reply({ error: "down" }, 500);
    if (address.includes("type=pitch")) {
      return reply({ events: [fcRecord("late-pitch", { type: "pitch", venue: "Hybrid: online and Berlin" })] });
    }
    if (address.includes("type=dinner")) return reply({ events: [fcRecord("0")] });
    const many = Array.from({ length: 200 }, (_, i) => fcRecord(String(i)));
    many[1] = fcRecord("web", { venue: "Online (Zoom)", is_free: false, price_min: 5, price_currency: "EUR" });
    many[2] = fcRecord("point", { venue: "Some Hall", lat: 52.5, lng: 13.4 });
    many[3] = fcRecord("broken", { title: "" });
    return reply({ events: many });
  });

const hcRecord = (id, more = {}) => ({
  id,
  name: `Made-up hack ${id}`,
  url: url(`hc/${id}`),
  description: "A made-up weekend",
  startAt: "2026-12-12",
  endAt: "2026-12-13",
  timezone: null,
  mode: "in_person",
  venue: null,
  city: "paris",
  cityLabel: "Paris",
  countryCode: "FR",
  themes: ["ai"],
  prizePool: null,
  isFree: null,
  registrationUrl: url(`hc/${id}/join`),
  registrationDeadline: "2026-12-01",
  organizer: "Made-up school",
  ...more,
});

const htRecord = {
  id: "11111111-1111-1111-1111-111111111111",
  name: "Made-up Track Hack",
  city: "Aachen",
  country_code: "de",
  date_start: "2026-12-19T00:00:00+00:00",
  date_end: "2026-12-20T00:00:00+00:00",
  topics: ["web3"],
  notes: null,
  url: url("ht/1"),
};

async function attempt(action) {
  try {
    return { value: await action() };
  } catch (error) {
    return { error };
  }
}

export async function discoverySyncCheck(tools = {}) {
  const sync = tools.synchronise ?? synchronise;
  const problems = [];
  let total = 0;
  let passed = 0;
  const expect = (name, ok) => {
    total += 1;
    if (ok) passed += 1;
    else problems.push(name);
  };

  // ---- requests
  const flaky = web((_, n) => (n < 3 ? reply({}, 500) : reply({ ok: 1 })));
  const again = await attempt(() => getJson(url("x"), flaky.options));
  expect("a failing request should be tried again", again.value?.ok === 1 && flaky.asked.length === 3);
  expect("the pauses should grow", flaky.pauses.join() === "1000,2000");
  expect(
    "requests should name the app and nobody else",
    flaky.asked[0]?.headers["user-agent"] === "start-hub-event-sync/1.0",
  );
  const missing = web(() => reply({}, 404));
  await attempt(() => getJson(url("x"), missing.options));
  expect("a wrong address should not be asked again", missing.asked.length === 1);
  const slow = web((_, n) => (n === 1 ? reply({}, 429, { "retry-after": "7" }) : reply({ ok: 1 })));
  await attempt(() => getJson(url("x"), slow.options));
  expect("a rate limit should be waited out", slow.pauses.join() === "7000");
  const hour = web(() => reply({}, 429, { "retry-after": "3600" }));
  const gaveUp = await attempt(() => getJson(url("x"), hour.options));
  expect("a very long wait should be left to the next run", Boolean(gaveUp.error) && hour.asked.length === 1);
  const down = web(() => reply({}, 503));
  await attempt(() => getJson(url("x"), down.options));
  expect("retries should stop", down.asked.length === 4);

  // ---- FounderCal
  const fcWeb = founderCalWeb();
  const fc = await attempt(() => founderCal(fcWeb.options).fetchEvents());
  const fcEvents = fc.value?.events ?? [];
  const fcNamed = (name) => fcEvents.find((e) => e.eventUrl === url(name));
  expect("FounderCal: a full answer should be split by type", Boolean(fcNamed("late-pitch")));
  expect("FounderCal: each event once", new Set(fcEvents.map((e) => e.eventUrl)).size === fcEvents.length);
  expect("FounderCal: unusable records are counted", fc.value?.skipped === 1 && fcEvents.length === 200);
  expect("FounderCal: a failing city is reported", fc.value?.missed.join() === "Munich");
  expect("FounderCal: requests are spaced out", fcWeb.pauses.filter((ms) => ms === 1100).length >= 4);
  const plainOne = fcNamed("5");
  expect(
    "FounderCal: unknown details stay unknown",
    plainOne?.format === null && plainOne.latitude === null && plainOne.end === null && plainOne.priceMin === null,
  );
  expect(
    "FounderCal: details are normalised",
    plainOne?.city === "Berlin" &&
      plainOne.country === "DE" &&
      plainOne.description === "Made-up text" &&
      plainOne.registrationUrl === url("5/join"),
  );
  expect("FounderCal: an online venue", fcNamed("web")?.format === "online" && fcNamed("web").city === null);
  expect("FounderCal: a hybrid venue keeps its city", fcNamed("late-pitch")?.format === "hybrid");
  expect("FounderCal: the kind sets the category", fcNamed("late-pitch")?.categories[0] === "Pitch competitions");
  expect("FounderCal: coordinates are kept", fcNamed("point")?.latitude === 52.5);
  const allDown = web((address) => (address.includes("?") ? reply({}, 500) : reply({ valid_cities: ["berlin"] })));
  expect(
    "FounderCal: nothing at all is a failure",
    Boolean((await attempt(() => founderCal(allDown.options).fetchEvents())).error),
  );

  // ---- Hackalendar
  const hcWeb = web((address) =>
    address.includes("offset=0")
      ? reply({ data: [hcRecord("a")], meta: { hasMore: true, nextOffset: 1 } })
      : reply({ data: [hcRecord("b", { startAt: "soon" })], meta: { hasMore: false } }),
  );
  const hc = await attempt(() => hackalendar(hcWeb.options).fetchEvents());
  expect("Hackalendar: every page is read", hcWeb.asked.length === 2 && hcWeb.asked[1].address.includes("offset=1"));
  expect("Hackalendar: unusable records are counted", hc.value?.skipped === 1);
  const hackA = hc.value?.events[0];
  expect(
    "Hackalendar: details are normalised",
    hackA?.start === "2026-12-12" &&
      hackA.city === "Paris" &&
      hackA.registrationDeadline === "2026-12-01" &&
      hackA.isFree === null &&
      hackA.categories.includes("AI and machine learning"),
  );
  const odd = web(() => reply({ message: "changed" }));
  expect(
    "Hackalendar: a changed answer is a failure, not an empty list",
    Boolean((await attempt(() => hackalendar(odd.options).fetchEvents())).error),
  );

  // ---- HackTrack EU
  const htWeb = web(() => reply({ data: [htRecord, { name: "No date" }] }));
  const ht = await attempt(() => hackTrack(htWeb.options).fetchEvents());
  const track = ht.value?.events[0];
  expect("HackTrack: only upcoming events are asked for", htWeb.asked[0]?.address.includes("status=upcoming"));
  expect("HackTrack: midnight means a day", track?.start === "2026-12-19" && track.end === "2026-12-20");
  expect(
    "HackTrack: unknown details stay unknown",
    track?.country === "DE" && track.organizer === null && track.isFree === null && track.format === null,
  );
  expect("HackTrack: unusable records are counted", ht.value?.skipped === 1);

  // ---- synchronisation
  const saved = (id, more) => madeUpEvent(id, more);
  const previous = {
    generatedAt: "2026-11-28T06:00:00.000Z",
    sources: [{ source: "hacktrack", lastSuccessAt: "2026-11-28T06:00:00.000Z" }],
    events: [
      saved("kept", { source: "hacktrack", title: "Saved one" }),
      saved("old", { source: "hacktrack", title: "Finished one", start: "2026-11-01" }),
      saved("city", { source: "foundercal", title: "Saved Munich night", city: "Munich" }),
      saved("gone", { source: "foundercal", title: "Cancelled night", city: "Berlin" }),
    ],
  };
  const providers = [
    founderCal(founderCalWeb().options),
    hackalendar(web(() => reply({ data: [hcRecord("a")], meta: {} })).options),
    hackTrack(web(() => reply({}, 500)).options),
  ];
  const run = await attempt(() => sync({ providers, previous, now: NOW }));
  const feed = run.value ?? { events: [], sources: [] };
  const has = (id) => feed.events.some((e) => e.id === id);
  const status = (source) => feed.sources.find((s) => s.source === source);
  expect(
    "one failing provider does not stop the others",
    feed.events.some((e) => e.source === "hackalendar"),
  );
  expect("a failing provider keeps its saved events", has("kept") && status("hacktrack")?.state === "failed");
  expect("finished events are removed", !has("old"));
  expect("the last success is remembered", status("hacktrack")?.lastSuccessAt === "2026-11-28T06:00:00.000Z");
  expect("a failing city keeps its saved events", has("city") && status("foundercal")?.state === "partial");
  expect("an event no longer listed disappears", !has("gone"));
  expect(
    "events come out soonest first",
    feed.events.every((e, i) => i === 0 || feed.events[i - 1].start <= e.start),
  );
  const later = await attempt(() => sync({ providers: [providers[1]], previous: feed, now: new Date("2026-11-29") }));
  const hcId = feed.events.find((e) => e.source === "hackalendar")?.id;
  const second = later.value?.events.find((e) => e.id === hcId);
  expect(
    "an event keeps its identity and when it was first seen",
    second?.firstSeenAt === NOW.toISOString() && second.syncedAt.startsWith("2026-11-29"),
  );

  // ---- places for events without coordinates
  const geo = web(() => reply([{ lat: "50.77", lon: "6.08" }]));
  const events = [
    saved("a", { city: "Aachen", country: "DE" }),
    saved("b", { city: "Aachen", country: "DE" }),
    saved("c", { city: "Berlin", country: "DE", latitude: 52.5, longitude: 13.4 }),
    saved("d", { city: "Berlin", country: "DE" }),
    saved("e", { format: "online", city: "Aachen", country: "DE" }),
  ];
  const located = await addCoordinates(events, {}, geo.options);
  const [a, b, , d, e] = located.events;
  expect("a city is looked up once", geo.asked.length === 1 && a.latitude === 50.77 && b.latitude === 50.77);
  expect("a looked-up position is marked approximate", a.approximateLocation);
  expect("known city positions are reused", d.latitude === 52.5 && d.approximateLocation);
  expect("online events get no position", e.latitude === null);
  expect("lookups are spaced a second apart", geo.pauses[0] >= 1000);
  const cached = web(() => reply([]));
  await addCoordinates(events, located.cache, cached.options);
  expect("saved answers are not asked again", cached.asked.length === 0);
  const nothing = web(() => reply([]));
  const none = await addCoordinates([events[0]], {}, nothing.options);
  expect("a city nobody knows stays without a position", none.events[0].latitude === null);

  return { total, passed, problems };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  // The check must be able to fail: a synchronisation that forgets saved events.
  const forgets = (options) => synchronise({ ...options, previous: null });
  const broken = await discoverySyncCheck({ synchronise: forgets });
  const result = await discoverySyncCheck();
  if (broken.problems.length === 0) {
    result.problems.push("a synchronisation that forgets saved events still passed. This check has been weakened.");
  }
  console.log(
    `Event providers and sync: ${result.passed} of ${result.total} checks correct (made-up answers, no network)`,
  );
  for (const p of result.problems) console.log(`  WRONG  ${p}`);
  process.exit(result.problems.length === 0 ? 0 : 1);
}
