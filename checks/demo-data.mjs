// Check: the demo data.
// Saving works, "Reset demo" really resets, damaged data is reported, and the
// sample data holds nothing that looks like a real person's details.
import { fileURLToPath } from "node:url";
import { STORAGE_KEY, createStore } from "../src/lib/data/store.ts";
import { createSampleData } from "../src/lib/core/sample-data.ts";
import { LIMITS, cleanEvent } from "../src/lib/core/validation.ts";
import { DEMO_ACCOUNTS } from "../src/lib/core/demo-accounts.ts";
import { createDemoBackend } from "../src/lib/data/demo-backend.ts";

function memory(initial = {}) {
  const saved = new Map(Object.entries(initial));
  return {
    saved,
    getItem: (key) => (saved.has(key) ? saved.get(key) : null),
    setItem: (key, value) => saved.set(key, String(value)),
  };
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// make: the store under test. The self-test passes a broken one on purpose.
export function demoCheck(make = createStore) {
  const problems = [];
  let total = 0;
  let passed = 0;
  const expect = (name, ok) => {
    total += 1;
    if (ok) passed += 1;
    else problems.push(name);
  };

  const storage = memory();
  const store = make(() => storage);
  const first = store.load();
  expect("a first visit should show the sample data", same(first.data, createSampleData()) && first.problem === null);
  expect("a first visit should save the sample data", storage.saved.has(STORAGE_KEY));

  const edited = createSampleData();
  edited.events[0].title = "Changed by the check";
  store.save(edited);
  expect("a saved change should still be there after a reload", same(make(() => storage).load().data, edited));

  const reset = store.reset();
  expect("reset should return the sample data", same(reset.data, createSampleData()));
  expect("reset should also replace the saved data", same(make(() => storage).load().data, createSampleData()));

  for (const [label, text] of [
    ["text that is not JSON", "{not json"],
    ["data of the wrong shape", JSON.stringify({ version: 1, events: "none" })],
    ["a current person who does not exist", JSON.stringify({ ...createSampleData(), currentPersonId: "nobody" })],
  ]) {
    const damaged = memory({ [STORAGE_KEY]: text });
    const result = make(() => damaged).load();
    expect(`${label} should be reported as unreadable`, result.problem === "unreadable");
    expect(`${label} should fall back to the sample data`, same(result.data, createSampleData()));
    expect(`${label} should not be overwritten just by looking`, damaged.saved.get(STORAGE_KEY) === text);
  }

  const blocked = () => {
    throw new Error("blocked");
  };
  const refusing = make(() => ({ getItem: blocked, setItem: blocked }));
  expect("blocked storage should be reported on load", refusing.load().problem === "unavailable");
  expect("blocked storage should be reported on save", refusing.save(createSampleData()).problem === "unavailable");

  // Demo logins. Every change happens at once; the promise only reports a refusal.
  const kept = memory();
  const session = () => {
    const tab = memory();
    return { ...tab, removeItem: (key) => tab.saved.delete(key) };
  };
  const firstTab = session();
  const demo = createDemoBackend(
    () => kept,
    () => firstTab,
  );
  const role = (backend) => {
    const state = backend.getState();
    return state.status === "ready"
      ? state.data.people.find((p) => p.id === state.data.currentPersonId).role
      : state.status;
  };
  const ignore = () => {};
  const login = (backend, i) => backend.signIn(DEMO_ACCOUNTS[i].email, DEMO_ACCOUNTS[i].password).catch(ignore);
  expect("nobody should be logged in on a first visit", role(demo) === "signed-out");
  demo.signIn(DEMO_ACCOUNTS[0].email, "wrong-password").catch(ignore);
  expect("a wrong password must not log in", role(demo) === "signed-out");
  DEMO_ACCOUNTS.forEach((account, i) => {
    login(demo, i);
    expect(
      `the ${account.label} login should give the ${account.label.toLowerCase()} role`,
      role(demo) === account.label.toLowerCase(),
    );
    expect(`the ${account.label} login should know its email`, demo.getState().email === account.email);
    demo.signOut();
    expect(`logging out of the ${account.label} login should end it`, role(demo) === "signed-out");
  });
  expect(
    "there should be one demo login for each role",
    DEMO_ACCOUNTS.map((a) => a.label).join() === "Admin,Member,Participant",
  );
  expect(
    "demo logins must use the reserved .invalid domain",
    DEMO_ACCOUNTS.every((a) => a.email.endsWith(".invalid")),
  );
  login(demo, 0);
  expect(
    "a login should survive reloading the tab",
    role(
      createDemoBackend(
        () => kept,
        () => firstTab,
      ),
    ) === "admin",
  );
  const secondTab = session();
  const other = createDemoBackend(
    () => kept,
    () => secondTab,
  );
  login(other, 2);
  expect(
    "two tabs should keep two different logins",
    role(other) === "participant" &&
      role(
        createDemoBackend(
          () => kept,
          () => firstTab,
        ),
      ) === "admin",
  );
  other.setEnrolled("e-sprint", true).catch(ignore);
  const sprint = () => JSON.parse(kept.saved.get(STORAGE_KEY)).events.find((e) => e.id === "e-sprint");
  expect("an enrolment should be saved", sprint().rsvps.join() === "p-toni");
  other.reset();
  expect(
    "reset should undo enrolments and keep you logged in",
    sprint().rsvps.length === 0 && role(other) === "participant",
  );

  // The demo backend saves what is allowed, and nothing else.
  demo.reset();
  const savedPosts = () => JSON.parse(kept.saved.get(STORAGE_KEY)).posts;
  const before = savedPosts().length;
  const attempt = (input) => demo.createPost(input).catch(ignore);
  attempt({ kind: "question", title: "  Saved  ", body: "Message" });
  expect(
    "a new entry should be saved",
    savedPosts().some((p) => p.title === "Saved"),
  );
  attempt({ kind: "question", title: "   ", body: "Message" });
  attempt({ kind: "question", title: "Title", body: "x".repeat(LIMITS.body + 1) });
  for (const image of [
    "https://start-hub.invalid/a.jpg",
    "javascript:alert(1)",
    "data:image/svg+xml;base64,AAAA",
    `data:image/jpeg;base64,${"A".repeat(LIMITS.image)}`,
  ]) {
    attempt({ kind: "question", title: "Title", body: "Message", image });
  }
  login(demo, 2);
  attempt({ kind: "announcement", title: "Title", body: "Message" });
  expect("empty, oversized, unsafe or forbidden entries must not be saved", savedPosts().length === before + 1);
  const picture = "data:image/jpeg;base64,AAAA";
  attempt({ kind: "question", title: "With picture", body: "Message", image: picture });
  expect(
    "a picture should be saved with its entry",
    savedPosts().find((p) => p.title === "With picture")?.image === picture,
  );

  // A full browser: the entry with the picture is refused, not silently lost.
  const full = memory();
  const fullTab = session();
  const crowded = createDemoBackend(
    () => full,
    () => fullTab,
  );
  login(crowded, 0);
  const count = crowded.getState().data?.posts.length;
  full.setItem = () => {
    throw new Error("quota");
  };
  crowded.createPost({ kind: "post", title: "Title", body: "Message", image: picture }).catch(ignore);
  expect(
    "a picture that cannot be saved must not appear as published",
    crowded.getState().data?.posts.length === count,
  );

  const good = {
    title: "Title",
    date: "2027-02-01",
    startTime: "18:00",
    endTime: "20:00",
    place: "Place",
    link: "https://start-hub.invalid/x",
    description: "",
    visibility: "public",
  };
  const rejects = (change) => {
    try {
      cleanEvent({ ...good, ...change });
      return false;
    } catch {
      return true;
    }
  };
  expect("a complete event should be accepted", !rejects({}));
  for (const [label, change] of [
    ["without a title", { title: " " }],
    ["without a place", { place: "" }],
    ["on a day that does not exist", { date: "2027-02-30" }],
    ["without a start time", { startTime: "" }],
    ["at an impossible time", { startTime: "25:00" }],
    ["ending before it starts", { endTime: "17:00" }],
    ["with a link that runs code", { link: "javascript:alert(1)" }],
  ]) {
    expect(`an event ${label} must be refused`, rejects(change));
  }

  const data = createSampleData();
  const texts = [
    ...data.people.map((p) => p.name),
    ...data.events.flatMap((e) => [e.title, e.place, e.description]),
    ...data.pitches.flatMap((p) => [
      p.team,
      p.oneLiner,
      p.problem,
      ...p.feedback.flatMap((f) => [f.strength, f.improve]),
    ]),
    ...data.board.flatMap((b) => [b.title, b.details]),
    ...data.events.flatMap((e) =>
      e.handover ? [e.handover.worked, e.handover.change, ...e.handover.checklist.map((i) => i.text)] : [],
    ),
    ...data.posts.flatMap((p) => [p.title, p.body, ...p.replies.map((r) => r.body)]),
  ];
  expect("sample data must hold no email addresses", !texts.some((t) => /[^\s@]+@[^\s@]+\.[a-z]{2,}/i.test(t)));
  expect("sample data must hold no phone numbers", !texts.some((t) => /\+?\d[\d ()/-]{6,}\d/.test(t)));
  expect(
    "every sample person must be marked as a sample",
    data.people.every((p) => p.name.endsWith(" Sample")),
  );
  expect(
    "sample links must use the reserved .invalid domain",
    data.events.every((e) => e.link === null || new URL(e.link).hostname.endsWith(".invalid")),
  );
  const ids = [...data.people, ...data.events, ...data.posts, ...data.posts.flatMap((p) => p.replies)].map((x) => x.id);
  expect("sample ids must be unique", new Set(ids).size === ids.length);
  const people = new Set(data.people.map((p) => p.id));
  expect(
    "every sample RSVP, post and reply must belong to a sample person",
    [
      ...data.events.flatMap((e) => e.rsvps),
      ...data.posts.flatMap((p) => [p.authorId, ...p.replies.map((r) => r.authorId)]),
    ].every((id) => people.has(id)),
  );

  return { total, passed, problems };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const result = demoCheck();
  console.log(`Demo data: ${result.passed} of ${result.total} checks correct`);
  for (const p of result.problems) console.log(`  WRONG  ${p}`);
  process.exit(result.problems.length === 0 ? 0 : 1);
}
