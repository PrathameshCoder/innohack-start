// Check: the checks themselves.
// A check that cannot fail is not a check. Before trusting a green result, this proves
// that a helper giving no answers is caught, and that known slop is flagged.
import { fileURLToPath } from "node:url";
import { runCases } from "./run-cases.mjs";
import { SCAN_ROOTS, findSlop } from "./slop-scan.mjs";
import { permissionCheck } from "./permissions.mjs";
import { demoCheck } from "./demo-data.mjs";
import { buildCheck } from "./build-output.mjs";
import { findSecretKeys } from "./secrets.mjs";
import { messageCheck } from "./messages.mjs";
import { helperCheck } from "./event-helper.mjs";
import { calendarCheck } from "./calendar.mjs";
import { featureCheck } from "./features.mjs";
import { voiceCheck } from "./voice.mjs";
import { discoveryCheck } from "./discovery.mjs";
import { voiceSettings } from "../src/lib/voice/settings.ts";
import { signToken } from "../tools/voice-token-server.mjs";
import { rerunEvent } from "../src/lib/core/features.ts";
import { googleCalendarUrl, icsFile } from "../src/lib/calendar/calendar.ts";
import { extractEvent } from "../src/lib/event-helper/extract.ts";
import { writeMessages } from "../src/lib/event-helper/messages.ts";
import { confirmationEmail } from "../src/lib/core/email.ts";
import { createStore } from "../src/lib/data/store.ts";
import { discover } from "../src/lib/discovery/application/discover.ts";

export function selfTest() {
  const problems = [];

  const withBrokenHelper = runCases(() => ({}));
  if (withBrokenHelper.total > 0 && withBrokenHelper.passed > 0) {
    problems.push(
      `a helper that returns no answers still passed ${withBrokenHelper.passed} of ${withBrokenHelper.total} cases. The case check has been weakened.`,
    );
  }
  if (findSlop("Lorem ipsum dolor sit amet").length === 0) {
    problems.push("the slop scan no longer flags filler text. The slop scan has been weakened.");
  }
  if (findSlop("A painting quote in ten seconds.").length > 0) {
    problems.push("the slop scan flags ordinary text. It would cry wolf.");
  }
  if (!["site", "src", "public"].every((name) => SCAN_ROOTS.includes(name))) {
    problems.push("the slop scan skips a folder a customer can see. The slop scan has been weakened.");
  }
  if (permissionCheck({ can: () => true }).problems.length === 0) {
    problems.push("rules that allow everyone everything still passed. The permission check has been weakened.");
  }
  if (permissionCheck({ can: () => false }).problems.length === 0) {
    problems.push("rules that refuse everything still passed. The permission check has been weakened.");
  }
  if (permissionCheck({ changeRole: (data) => data }).problems.length === 0) {
    problems.push("a role change that checks nothing still passed. The permission check has been weakened.");
  }
  const anyoneWrites = (data, input, id) => ({
    ...data,
    posts: [...data.posts, { ...input, id, authorId: data.currentPersonId, replies: [] }],
  });
  if (permissionCheck({ createPost: anyoneWrites }).problems.length === 0) {
    problems.push("letting anyone publish anything still passed. The permission check has been weakened.");
  }
  const anyoneEdits = (data, id, input, newId) => ({
    ...data,
    events: id
      ? data.events.map((e) => (e.id === id ? { ...e, ...input } : e))
      : [...data.events, { ...input, id: newId, rsvps: [], createdBy: data.currentPersonId }],
  });
  if (permissionCheck({ saveEvent: anyoneEdits }).problems.length === 0) {
    problems.push("letting anyone edit any event still passed. The permission check has been weakened.");
  }
  const forgetsThePlace = (event, name, to) => {
    const email = confirmationEmail(event, name, to);
    return { ...email, body: email.body.replace(event.place, "") };
  };
  if (messageCheck(forgetsThePlace).problems.length === 0) {
    problems.push("an email without the place still passed. The messages check has been weakened.");
  }
  const guesses = (notes, today) => {
    const result = extractEvent(notes, today);
    return { ...result, facts: { ...result.facts, place: result.facts.place ?? "Nuremberg" } };
  };
  if (helperCheck({ extract: guesses }).problems.length === 0) {
    problems.push("a helper that invents a place still passed. The event helper check has been weakened.");
  }
  const silent = (notes, today) => ({ ...extractEvent(notes, today), issues: [] });
  if (helperCheck({ extract: silent }).problems.length === 0) {
    problems.push("a helper that flags nothing still passed. The event helper check has been weakened.");
  }
  const dropsTheTime = (facts) => {
    const messages = writeMessages(facts);
    return { ...messages, caption: messages.caption.replace(facts.startTime, "") };
  };
  if (helperCheck({ write: dropsTheTime }).problems.length === 0) {
    problems.push("a caption without the time still passed. The event helper check has been weakened.");
  }
  // A writer that forgets summer time and always takes one hour off.
  const alwaysWinter = (event, now) =>
    icsFile(event, now).replace(
      /DTSTART:\S+/,
      `DTSTART:${new Date(Date.parse(`${event.date}T${event.startTime}:00Z`) - 3_600_000)
        .toISOString()
        .replace(/[-:]|\.\d{3}/g, "")}`,
    );
  if (calendarCheck({ ics: alwaysWinter }).problems.length === 0) {
    problems.push("a calendar file that ignores summer time still passed. The calendar check has been weakened.");
  }
  const noZone = (event) => googleCalendarUrl(event).replace(/&ctz=[^&]+/, "");
  if (calendarCheck({ google: noZone }).problems.length === 0) {
    problems.push("a Google link without a time zone still passed. The calendar check has been weakened.");
  }
  // Feedback that skips every rule, and a rerun that keeps the old ticks.
  const anyFeedback = (data, pitchId, input, id) => ({
    ...data,
    pitches: data.pitches.map((p) =>
      p.id === pitchId ? { ...p, feedback: [...p.feedback, { ...input, id, authorId: data.currentPersonId }] } : p,
    ),
  });
  if (featureCheck({ giveFeedback: anyFeedback }).problems.length === 0) {
    problems.push("feedback without any rules still passed. The features check has been weakened.");
  }
  const keepsTicks = (data, sourceId, input, id) => {
    const next = rerunEvent(data, sourceId, input, id);
    const source = data.events.find((e) => e.id === sourceId);
    return { ...next, events: next.events.map((e) => (e.id === id ? { ...e, handover: source.handover } : e)) };
  };
  if (featureCheck({ rerunEvent: keepsTicks }).problems.length === 0) {
    problems.push("a rerun that copies old ticks still passed. The features check has been weakened.");
  }
  // Voice settings that accept any address, and a token that hands out control.
  const anyAddress = (id, url) => (url ? { source: "endpoint", url } : voiceSettings(id, url));
  if (voiceCheck({ voiceSettings: anyAddress }).problems.length === 0) {
    problems.push("voice settings that accept any address still passed. The voice check has been weakened.");
  }
  const tooMuch = (keys, wanted, now) => {
    const [head, body] = signToken(keys, wanted, now).split(".");
    const claims = JSON.parse(Buffer.from(body, "base64url").toString());
    const changed = Buffer.from(JSON.stringify({ ...claims, video: { ...claims.video, roomAdmin: true } }));
    return `${head}.${changed.toString("base64url")}.none`;
  };
  if (voiceCheck({ signToken: tooMuch }).problems.length === 0) {
    problems.push("an unsigned token with control over rooms still passed. The voice check has been weakened.");
  }
  // Event discovery that trusts outside text, ignores the radius or keeps duplicates.
  if (discoveryCheck({ cleanText: (value) => value }).problems.length === 0) {
    problems.push("outside text passed through unchanged still passed. The discovery check has been weakened.");
  }
  const noRadius = (events, query, now) => discover(events, { ...query, radiusKm: null }, now);
  if (discoveryCheck({ discover: noRadius }).problems.length === 0) {
    problems.push("a search that ignores the radius still passed. The discovery check has been weakened.");
  }
  if (discoveryCheck({ deduplicate: (events) => events }).problems.length === 0) {
    problems.push("keeping every duplicate still passed. The discovery check has been weakened.");
  }
  // Built from parts, so this file does not itself look like it holds a key.
  const madeUpKey = ["sb", "secret", "madeUpForThisTest123"].join("_");
  if (findSecretKeys(madeUpKey).length === 0) {
    problems.push("a secret database key was not noticed. The secret key check has been weakened.");
  }
  const neverResets = (getStorage) => {
    const store = createStore(getStorage);
    return { ...store, reset: () => store.load() };
  };
  if (demoCheck(neverResets).problems.length === 0) {
    problems.push("a reset that does nothing still passed. The demo data check has been weakened.");
  }
  if (buildCheck("no-such-build-folder", "").problems.length === 0) {
    problems.push("a missing build still passed. The built app check has been weakened.");
  }
  return { problems };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const result = selfTest();
  console.log(result.problems.length === 0 ? "Self-test: the checks can still fail" : "Self-test: FAILED");
  for (const p of result.problems) console.log(`  BROKEN ${p}`);
  process.exit(result.problems.length === 0 ? 0 : 1);
}
