// Check: what each role may do.
// The table below is OUR ASSUMPTION, not confirmed by START. When START confirms
// or corrects it, change this table and src/lib/core/permissions.ts together.
import { fileURLToPath } from "node:url";
import { ACTIONS, ROLES, can } from "../src/lib/core/permissions.ts";
import {
  changeRole,
  createPost,
  deleteEvent,
  saveEvent,
  setEnrolled,
  updateProfile,
  viewAs,
  visibleEvents,
  visiblePosts,
} from "../src/lib/core/actions.ts";
import { createSampleData } from "../src/lib/core/sample-data.ts";

const Y = true;
const N = false;
const open = { visibility: "public" };
const closed = { visibility: "members" };
const post = { kind: "post" };
const question = { kind: "question" };
const announcement = { kind: "announcement" };

// action, aimed at, admin, member, participant
const EXPECTED = [
  ["event.view", open, Y, Y, Y],
  ["event.view", closed, Y, Y, N],
  ["event.rsvp", open, Y, Y, Y],
  ["event.rsvp", closed, Y, Y, N],
  ["event.create", {}, Y, Y, N],
  ["event.edit", { own: false }, Y, N, N],
  ["event.edit", { own: true }, Y, Y, N],
  ["event.delete", {}, Y, N, N],
  ["helper.use", {}, Y, N, N],
  ["post.view", post, Y, Y, N],
  ["post.view", question, Y, Y, Y],
  ["post.view", announcement, Y, Y, Y],
  ["post.create", {}, Y, Y, N],
  ["question.create", {}, Y, Y, Y],
  ["announcement.create", {}, Y, Y, N],
  ["reply.create", {}, Y, Y, N],
  ["post.edit", {}, Y, N, N],
  ["post.delete", {}, Y, N, N],
  ["roles.manage", {}, Y, N, N],
  ["handover.view", {}, Y, Y, N],
  ["pitch.view", { own: true }, Y, Y, Y],
  ["pitch.view", { own: false }, Y, Y, N],
  ["pitch.create", {}, Y, Y, Y],
  ["pitch.edit", { own: true }, Y, Y, Y],
  ["pitch.edit", { own: false }, Y, N, N],
  ["pitch.feedback", { own: true }, N, N, N],
  ["pitch.feedback", { own: false }, Y, Y, N],
  ["pitch.feedback", {}, N, N, N],
  ["board.view", {}, Y, Y, Y],
  ["board.post", {}, Y, Y, Y],
  ["board.respond", { own: true }, N, N, N],
  ["board.respond", { own: false }, Y, Y, Y],
  ["board.respond", {}, N, N, N],
  ["board.manage", { own: true }, Y, Y, Y],
  ["board.manage", { own: false }, Y, N, N],
  ["voice.join", {}, Y, Y, Y],
];
const ORDER = ["admin", "member", "participant"];

function refused(change) {
  try {
    change();
    return false;
  } catch {
    return true;
  }
}

// rules: the functions under test. The self-test passes broken ones on purpose.
export function permissionCheck(rules = {}) {
  const allowed = rules.can ?? can;
  const assign = rules.changeRole ?? changeRole;
  const write = rules.createPost ?? createPost;
  const save = rules.saveEvent ?? saveEvent;
  const problems = [];
  let total = 0;
  let passed = 0;
  const expect = (name, ok) => {
    total += 1;
    if (ok) passed += 1;
    else problems.push(name);
  };

  for (const [action, subject, ...answers] of EXPECTED) {
    const label = `${action}${Object.keys(subject).length ? ` ${JSON.stringify(subject)}` : ""}`;
    ORDER.forEach((role, i) => {
      expect(
        `${role} ${answers[i] ? "should be allowed" : "must be refused"}: ${label}`,
        allowed(role, action, subject) === answers[i],
      );
    });
  }

  const listed = new Set(EXPECTED.map(([action]) => action));
  for (const action of ACTIONS) expect(`action "${action}" has no row in the expected table`, listed.has(action));
  expect(`the roles should be exactly ${ORDER.join(", ")}`, [...ROLES].sort().join() === [...ORDER].sort().join());

  // Anything unknown or incomplete is refused.
  expect("an unknown role must be refused", allowed("visitor", "event.view", open) === false);
  expect("an unknown action must be refused", allowed("admin", "event.fly") === false);
  expect(
    "a participant must be refused an event of unknown visibility",
    allowed("participant", "event.view") === false,
  );
  expect("a participant must be refused a post of unknown kind", allowed("participant", "post.view") === false);

  // The rules are enforced when data changes, not only on screen.
  const as = (id) => viewAs(createSampleData(), id);
  expect(
    "a member must not be able to change roles",
    refused(() => assign(as("p-mika"), "p-toni", "admin")),
  );
  expect(
    "a participant must not be able to change roles",
    refused(() => assign(as("p-toni"), "p-toni", "admin")),
  );
  expect(
    "the only admin must not be able to lose the admin role",
    refused(() => assign(as("p-alex"), "p-alex", "member")),
  );
  let changed = null;
  try {
    changed = assign(as("p-alex"), "p-toni", "member");
  } catch {
    // Reported on the next line.
  }
  expect("an admin should be able to change a role", changed?.people.find((p) => p.id === "p-toni")?.role === "member");

  // The lists on screen leave out what a role may not see.
  const participant = as("p-toni");
  expect(
    "a participant's event list must hold public events only",
    visibleEvents(participant).length > 0 && visibleEvents(participant).every((e) => e.visibility === "public"),
  );
  expect(
    "a participant's community list must hold questions and announcements only",
    visiblePosts(participant).length > 0 && visiblePosts(participant).every((p) => p.kind !== "post"),
  );

  // Events: who may make, change, remove and join them.
  const draft = {
    title: "New title",
    date: "2027-02-01",
    startTime: "18:00",
    endTime: null,
    place: "Sample Room C",
    link: null,
    description: "",
    visibility: "public",
  };
  const attempt = (change) => {
    try {
      return change();
    } catch {
      return null;
    }
  };
  const event = (data, id) => data?.events.find((e) => e.id === id);
  for (const [id, who, may] of [
    ["p-alex", "an admin", Y],
    ["p-mika", "a member", Y],
    ["p-toni", "a participant", N],
  ]) {
    const made = event(
      attempt(() => save(as(id), null, draft, "new")),
      "new",
    );
    expect(
      `${who} ${may ? "should be able" : "must not be able"} to create an event`,
      may ? made?.createdBy === id && made.rsvps.length === 0 : !made,
    );
  }
  // e-breakfast was made by the member Mika, e-pitch by someone else.
  for (const [id, who, target, may] of [
    ["p-alex", "an admin", "e-breakfast", Y],
    ["p-alex", "an admin", "e-pitch", Y],
    ["p-mika", "the member who made it", "e-breakfast", Y],
    ["p-mika", "a member who did not make it", "e-pitch", N],
    ["p-kim", "another member", "e-breakfast", N],
    ["p-toni", "a participant", "e-breakfast", N],
  ]) {
    const before = event(createSampleData(), target);
    const after = event(
      attempt(() => save(as(id), target, draft, "unused")),
      target,
    );
    expect(
      `${who} ${may ? "should be able" : "must not be able"} to edit ${target}`,
      may ? after?.title === "New title" : after?.title !== "New title",
    );
    if (may) {
      expect(
        `editing ${target} as ${who} must keep who made it and who is going`,
        after?.createdBy === before.createdBy && after.rsvps.join() === before.rsvps.join(),
      );
    }
  }
  expect(
    "a member must not delete even their own event",
    refused(() => deleteEvent(as("p-mika"), "e-breakfast")),
  );
  expect(
    "a participant must not delete an event",
    refused(() => deleteEvent(as("p-toni"), "e-breakfast")),
  );
  const removed = attempt(() => deleteEvent(as("p-alex"), "e-breakfast"));
  expect("an admin should be able to delete an event", removed !== null && !event(removed, "e-breakfast"));

  const today = "2026-11-28";
  const going = (data, id) => event(data, id)?.rsvps.join();
  const joined = attempt(() => setEnrolled(as("p-toni"), "e-breakfast", true, today));
  expect("a participant should be able to enrol", going(joined, "e-breakfast") === "p-mika,p-toni");
  expect(
    "enrolling twice must count once",
    joined !== null && going(setEnrolled(joined, "e-breakfast", true, today), "e-breakfast") === "p-mika,p-toni",
  );
  expect(
    "withdrawing must remove only yourself",
    joined !== null && going(setEnrolled(joined, "e-breakfast", false, today), "e-breakfast") === "p-mika",
  );
  expect(
    "a participant must not enrol for a members event",
    refused(() => setEnrolled(as("p-toni"), "e-planning", true, today)),
  );
  expect(
    "nobody should enrol for a past event",
    refused(() => setEnrolled(as("p-alex"), "e-welcome", true, today)),
  );
  expect(
    "enrolling on the day itself should work",
    !refused(() => setEnrolled(as("p-toni"), "e-breakfast", true, "2026-12-05")),
  );

  // Who may write what, when the data changes.
  const entry = (kind) => ({ kind, title: "Title", body: "Message" });
  for (const [id, who, kinds] of [
    ["p-alex", "an admin", { question: Y, post: Y, announcement: Y }],
    ["p-mika", "a member", { question: Y, post: Y, announcement: Y }],
    ["p-toni", "a participant", { question: Y, post: N, announcement: N }],
  ]) {
    for (const [kind, may] of Object.entries(kinds)) {
      let made = null;
      try {
        made = write(as(id), entry(kind), "new").posts.find((p) => p.id === "new");
      } catch {
        // Refused.
      }
      expect(
        `${who} ${may ? "should be able" : "must not be able"} to publish a ${kind}`,
        may ? made?.kind === kind && made.authorId === id : !made,
      );
    }
  }
  const renamed = updateProfile(as("p-toni"), { name: " New Sample ", about: "", role: "admin" });
  const toni = renamed.people.find((p) => p.id === "p-toni");
  expect(
    "editing a profile should change the name and never the role",
    toni?.name === "New Sample" && toni.role === "participant",
  );
  expect(
    "editing a profile must not change anyone else",
    renamed.people.filter((p) => p.id !== "p-toni").every((p) => p.name !== "New Sample"),
  );
  const member = as("p-mika");
  expect("a member should see all events", visibleEvents(member).length === member.events.length);
  expect("a member should see all posts", visiblePosts(member).length === member.posts.length);

  return { total, passed, problems };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const result = permissionCheck();
  console.log(
    `Role permissions: ${result.passed} of ${result.total} as expected (our assumption, not confirmed by START)`,
  );
  for (const p of result.problems) console.log(`  WRONG  ${p}`);
  process.exit(result.problems.length === 0 ? 0 : 1);
}
