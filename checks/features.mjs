// Check: the three START features follow their rules.
// "Run it again", the pitch room and the ask-and-offer board are our own ideas,
// not yet confirmed with START.
import { fileURLToPath } from "node:url";
import * as real from "../src/lib/core/features.ts";
import { viewAs } from "../src/lib/core/actions.ts";
import { createSampleData } from "../src/lib/core/sample-data.ts";
import { createStore, STORAGE_KEY } from "../src/lib/data/store.ts";

// tools: functions under test. The self-test passes broken ones on purpose.
export function featureCheck(tools = {}) {
  const f = { ...real, ...tools };
  const problems = [];
  let total = 0;
  let passed = 0;
  const expect = (name, ok) => {
    total += 1;
    if (ok) passed += 1;
    else problems.push(name);
  };
  const as = (id, data = createSampleData()) => viewAs(data, id);
  const attempt = (change) => {
    try {
      return change();
    } catch {
      return null;
    }
  };
  const refused = (change) => attempt(change) === null;

  // ---------------------------------------------------------------- Run it again
  const notes = {
    worked: "Good",
    change: "Earlier",
    checklist: [
      { text: " Step ", done: true },
      { text: "", done: false },
    ],
  };
  const noted = attempt(() => f.saveHandover(as("p-alex"), "e-welcome", notes));
  const saved = noted?.events.find((e) => e.id === "e-welcome").handover;
  expect("an admin should be able to write a handover", saved?.worked === "Good");
  expect(
    "empty checklist steps should be dropped",
    saved?.checklist.length === 1 && saved.checklist[0].text === "Step",
  );
  expect(
    "a member may write the handover of their own event",
    !refused(() => f.saveHandover(as("p-mika"), "e-breakfast", notes)),
  );
  expect(
    "a member must not write someone else's handover",
    refused(() => f.saveHandover(as("p-mika"), "e-welcome", notes)),
  );
  expect(
    "a participant must not write a handover",
    refused(() => f.saveHandover(as("p-toni"), "e-welcome", notes)),
  );

  const draft = {
    title: "Welcome Evening",
    date: "2027-03-04",
    startTime: "18:00",
    endTime: "20:00",
    place: "Sample Room A, Nuremberg",
    link: null,
    description: "",
    visibility: "public",
  };
  const again = attempt(() => f.rerunEvent(as("p-alex"), "e-welcome", draft, "next"));
  const next = again?.events.find((e) => e.id === "next");
  const old = createSampleData().events.find((e) => e.id === "e-welcome");
  expect("running an event again should make a new event linked to the old one", next?.copiedFrom === "e-welcome");
  expect("the new run should start with nobody enrolled", next?.rsvps.length === 0);
  expect(
    "the checklist should come along",
    next?.handover?.checklist.map((i) => i.text).join() === old.handover.checklist.map((i) => i.text).join(),
  );
  expect("the checklist should start unticked", next?.handover?.checklist.every((i) => !i.done) === true);
  expect("the new run should start without notes", next?.handover?.worked === "" && next.handover.change === "");
  expect(
    "the old event must stay as it was",
    JSON.stringify(again?.events.find((e) => e.id === "e-welcome")) === JSON.stringify(old),
  );
  expect(
    "a new run needs its own date",
    refused(() => f.rerunEvent(as("p-alex"), "e-welcome", { ...draft, date: old.date }, "next")),
  );
  expect(
    "a new run without a date must be refused",
    refused(() => f.rerunEvent(as("p-alex"), "e-welcome", { ...draft, date: "" }, "next")),
  );
  expect(
    "a participant must not run an event again",
    refused(() => f.rerunEvent(as("p-toni"), "e-welcome", draft, "next")),
  );

  // ---------------------------------------------------------------- Pitch room
  expect(
    "a participant should see only their own pitch",
    f
      .visiblePitches(as("p-toni"))
      .map((p) => p.id)
      .join() === "t-lantern",
  );
  expect("a member should see every pitch", f.visiblePitches(as("p-mika")).length === 2);
  const pitch = { team: "T", oneLiner: "One line", problem: "A problem", stage: "idea" };
  const posted = attempt(() => f.createPitch(as("p-robin"), pitch, "new"));
  expect(
    "a participant should be able to post a pitch",
    posted?.pitches.find((p) => p.id === "new")?.authorId === "p-robin",
  );
  expect(
    "a pitch without a team name must be refused",
    refused(() => f.createPitch(as("p-robin"), { ...pitch, team: " " }, "new")),
  );
  const feedback = { problem: 5, solution: 4, delivery: 2, strength: "Clear", improve: "Slower" };
  expect(
    "a participant must not give feedback",
    refused(() => f.giveFeedback(as("p-robin"), "t-lantern", feedback, "x")),
  );
  expect(
    "nobody may rate their own pitch",
    refused(() => f.giveFeedback(as("p-kim"), "t-plot", feedback, "x")),
  );
  expect(
    "a score outside 1 to 5 must be refused",
    refused(() => f.giveFeedback(as("p-mika"), "t-plot", { ...feedback, delivery: 6 }, "x")),
  );
  expect(
    "feedback needs words, not only scores",
    refused(() => f.giveFeedback(as("p-mika"), "t-plot", { ...feedback, improve: "" }, "x")),
  );
  const rated = attempt(() => f.giveFeedback(as("p-mika"), "t-lantern", feedback, "x"));
  const lantern = rated?.pitches.find((p) => p.id === "t-lantern");
  expect("sending feedback again should replace it, not add to it", lantern?.feedback.length === 1);
  expect(
    "the average should be worked out from the scores",
    JSON.stringify(lantern && real.averageScores(lantern)) === '{"problem":5,"solution":4,"delivery":2}',
  );
  const two = attempt(() =>
    f.giveFeedback(
      as("p-alex", rated ?? createSampleData()),
      "t-lantern",
      { ...feedback, problem: 4, delivery: 3 },
      "y",
    ),
  );
  expect(
    "two people's scores should be averaged",
    two && real.averageScores(two.pitches.find((p) => p.id === "t-lantern")).problem === 4.5,
  );
  expect(
    "the team may tick off its own preparation",
    !refused(() => f.setPrep(as("p-toni"), "t-lantern", real.PREP_ITEMS[2], true)),
  );
  expect(
    "another participant must not tick it",
    refused(() => f.setPrep(as("p-robin"), "t-lantern", real.PREP_ITEMS[2], true)),
  );
  expect(
    "an invented preparation step must be refused",
    refused(() => f.setPrep(as("p-toni"), "t-lantern", "Pay a fee", true)),
  );
  expect(
    "another member must not delete a pitch",
    refused(() => f.deletePitch(as("p-mika"), "t-lantern")),
  );
  expect("an admin may delete a pitch", !refused(() => f.deletePitch(as("p-alex"), "t-lantern")));

  // ---------------------------------------------------------------- Ask and offer
  const { board } = createSampleData();
  const ids = (id) =>
    f
      .findMatches(
        board.find((e) => e.id === id),
        board,
      )
      .map((m) => m.entry.id)
      .join();
  expect("a design ask should match the pitch deck offer", ids("b-design") === "b-slides");
  expect("matching should work from the offer too", ids("b-slides") === "b-design");
  expect("an ask without a shared skill should match nothing", ids("b-code") === "");
  expect(
    "closed entries must not be matched",
    f.findMatches(
      board[0],
      board.map((e) => ({ ...e, open: e.id === board[0].id })),
    ).length === 0,
  );
  expect(
    "your own entries must not match each other",
    f.findMatches(
      board[0],
      board.map((e) => ({ ...e, authorId: board[0].authorId })),
    ).length === 0,
  );
  const entry = { kind: "ask", title: "Help", details: "Details", tags: ["Design", "Design", "Magic"] };
  const made = attempt(() => f.createEntry(as("p-toni"), entry, "new"));
  expect("only known skills should be kept, once", made?.board.find((e) => e.id === "new")?.tags.join() === "Design");
  expect(
    "an entry needs at least one known skill",
    refused(() => f.createEntry(as("p-toni"), { ...entry, tags: ["Magic"] }, "new")),
  );
  expect(
    "nobody may answer their own entry",
    refused(() => f.setResponse(as("p-toni"), "b-design", true)),
  );
  const answered = attempt(() => f.setResponse(as("p-mika"), "b-design", true));
  expect(
    "answering should record the person once",
    answered &&
      f
        .setResponse(answered, "b-design", true)
        .board.find((e) => e.id === "b-design")
        .responses.join() === "p-mika",
  );
  expect(
    "someone else must not close an entry",
    refused(() => f.setEntryOpen(as("p-mika"), "b-design", false)),
  );
  const closed = attempt(() => f.setEntryOpen(as("p-toni"), "b-design", false));
  expect("the author may close their entry", closed?.board.find((e) => e.id === "b-design").open === false);
  expect(
    "a closed entry must not take new answers",
    closed && refused(() => f.setResponse(viewAs(closed, "p-mika"), "b-design", true)),
  );
  expect(
    "someone else must not delete an entry",
    refused(() => f.deleteEntry(as("p-robin"), "b-design")),
  );
  expect("an admin may delete an entry", !refused(() => f.deleteEntry(as("p-alex"), "b-design")));

  // Data saved before these features existed still opens.
  const before = createSampleData();
  delete before.pitches;
  delete before.board;
  const storage = new Map([[STORAGE_KEY, JSON.stringify(before)]]);
  const loaded = createStore(() => ({
    getItem: (k) => storage.get(k) ?? null,
    setItem: (k, v) => storage.set(k, v),
  })).load();
  expect(
    "older saved data should open and gain the new sample entries",
    loaded.problem === null && loaded.data.pitches.length === 2 && loaded.data.board.length === 4,
  );

  return { total, passed, problems };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const result = featureCheck();
  console.log(`START features: ${result.passed} of ${result.total} checks correct (our ideas, unconfirmed)`);
  for (const p of result.problems) console.log(`  WRONG  ${p}`);
  process.exit(result.problems.length === 0 ? 0 : 1);
}
