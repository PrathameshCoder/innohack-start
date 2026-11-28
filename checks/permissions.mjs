// Check: what each role may do.
// The table below is OUR ASSUMPTION, not confirmed by START. When START confirms
// or corrects it, change this table and src/lib/core/permissions.ts together.
import { fileURLToPath } from "node:url";
import { ACTIONS, ROLES, can } from "../src/lib/core/permissions.ts";
import { changeRole, createPost, updateProfile, viewAs, visibleEvents, visiblePosts } from "../src/lib/core/actions.ts";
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
  ["event.create", {}, Y, N, N],
  ["event.edit", {}, Y, N, N],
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
  expect("a participant must be refused an event of unknown visibility", allowed("participant", "event.view") === false);
  expect("a participant must be refused a post of unknown kind", allowed("participant", "post.view") === false);

  // The rules are enforced when data changes, not only on screen.
  const as = (id) => viewAs(createSampleData(), id);
  expect("a member must not be able to change roles", refused(() => assign(as("p-mika"), "p-toni", "admin")));
  expect("a participant must not be able to change roles", refused(() => assign(as("p-toni"), "p-toni", "admin")));
  expect("the only admin must not be able to lose the admin role", refused(() => assign(as("p-alex"), "p-alex", "member")));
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
  console.log(`Role permissions: ${result.passed} of ${result.total} as expected (our assumption, not confirmed by START)`);
  for (const p of result.problems) console.log(`  WRONG  ${p}`);
  process.exit(result.problems.length === 0 ? 0 : 1);
}
