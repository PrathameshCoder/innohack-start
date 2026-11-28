// Check: the demo data.
// Saving works, "Reset demo" really resets, damaged data is reported, and the
// sample data holds nothing that looks like a real person's details.
import { fileURLToPath } from "node:url";
import { STORAGE_KEY, createStore } from "../src/lib/data/store.ts";
import { createSampleData } from "../src/lib/core/sample-data.ts";
import { LIMITS } from "../src/lib/core/validation.ts";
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

  // The demo backend saves what is allowed, and nothing else.
  const kept = memory();
  const demo = createDemoBackend(() => kept);
  const savedPosts = () => JSON.parse(kept.saved.get(STORAGE_KEY)).posts;
  demo.getState();
  const before = savedPosts().length;
  // The change happens at once; the promise only reports a refusal.
  const attempt = (input) => demo.createPost(input).catch(() => {});
  attempt({ kind: "question", title: "  Saved  ", body: "Message" });
  expect("a new entry should be saved", savedPosts().some((p) => p.title === "Saved"));
  attempt({ kind: "question", title: "   ", body: "Message" });
  attempt({ kind: "question", title: "Title", body: "x".repeat(LIMITS.body + 1) });
  demo.viewAs("p-toni");
  attempt({ kind: "announcement", title: "Title", body: "Message" });
  expect("empty, oversized or forbidden entries must not be saved", savedPosts().length === before + 1);

  const data = createSampleData();
  const texts = [
    ...data.people.map((p) => p.name),
    ...data.events.flatMap((e) => [e.title, e.place, e.description]),
    ...data.posts.flatMap((p) => [p.title, p.body, ...p.replies.map((r) => r.body)]),
  ];
  expect("sample data must hold no email addresses", !texts.some((t) => /[^\s@]+@[^\s@]+\.[a-z]{2,}/i.test(t)));
  expect("sample data must hold no phone numbers", !texts.some((t) => /\+?\d[\d ()/-]{6,}\d/.test(t)));
  expect("every sample person must be marked as a sample", data.people.every((p) => p.name.endsWith(" Sample")));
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
