// Check: the event helper.
// Reads every sample note in cases/samples.json and compares the facts and flags.
// Then makes sure the three messages say exactly those facts. The samples are
// OUR OWN and UNCONFIRMED; real, confirmed cases belong in cases/cases.json.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { FACTS, extractEvent } from "../src/lib/event-helper/extract.ts";
import { writeMessages } from "../src/lib/event-helper/messages.ts";
import { formatDate } from "../src/lib/core/dates.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
// The day the samples were written, so "in the past" does not change over time.
const TODAY = "2026-11-28";

// tools: the reader and writer under test. The self-test passes broken ones on purpose.
export function helperCheck(tools = {}) {
  const read = tools.extract ?? extractEvent;
  const write = tools.write ?? writeMessages;
  const problems = [];
  let total = 0;
  let passed = 0;
  const expect = (name, ok) => {
    total += 1;
    if (ok) passed += 1;
    else problems.push(name);
  };

  const samples = JSON.parse(readFileSync(join(root, "cases", "samples.json"), "utf8"));
  if (!Array.isArray(samples) || samples.length === 0) {
    return { total: 1, passed: 0, samples: 0, problems: ["cases/samples.json has no samples."] };
  }
  expect("sample names must be different", new Set(samples.map((s) => s.name)).size === samples.length);

  for (const sample of samples) {
    const label = `sample "${sample.name}"`;
    expect(`${label} must be labelled UNCONFIRMED`, String(sample.status).startsWith("UNCONFIRMED"));
    expect(
      `${label} must not claim a confirmation: confirmed cases belong in cases/cases.json`,
      !("confirmedBy" in sample),
    );
    const { facts, issues } = read(sample.notes, TODAY);
    for (const fact of FACTS) {
      const want = sample.expected?.[fact];
      expect(`${label}: ${fact} should be ${want}, the helper says ${facts[fact]}`, facts[fact] === want);
    }
    const flags = issues.map((i) => `${i.fact}:${i.flag}`).join(",");
    expect(
      `${label}: flags should be "${sample.expected?.flags}", the helper says "${flags}"`,
      flags === sample.expected?.flags,
    );
    // Never invented: text facts are copied from the notes, letter for letter.
    for (const fact of ["title", "place", "link"]) {
      expect(`${label}: the ${fact} must come from the notes`, !facts[fact] || sample.notes.includes(facts[fact]));
    }
    // Every needed fact that is empty is flagged, so nothing goes missing silently.
    for (const fact of ["title", "date", "startTime", "place"]) {
      expect(
        `${label}: the empty ${fact} must be flagged`,
        facts[fact] !== null || issues.some((i) => i.fact === fact && i.flag !== "optional"),
      );
    }
  }

  // The messages say the facts they were given: all of them, and no others.
  const complete = samples.map((s) => s.expected).filter((f) => f.title && f.date && f.startTime && f.place);
  expect("there should be complete samples to write messages from", complete.length >= 3);
  expect(
    "there should be complete samples with and without a link and an end time",
    complete.some((f) => f.link) &&
      complete.some((f) => !f.link) &&
      complete.some((f) => f.endTime) &&
      complete.some((f) => !f.endTime),
  );
  for (const facts of complete) {
    const messages = write(facts);
    const texts = {
      "WhatsApp message": messages.whatsapp,
      email: `${messages.email.subject}\n${messages.email.body}`,
      "social caption": messages.caption,
    };
    for (const [kind, text] of Object.entries(texts)) {
      const label = `${kind} for "${facts.title}"`;
      for (const [fact, value] of [
        ["title", facts.title],
        ["date", formatDate(facts.date)],
        ["start time", facts.startTime],
        ["place", facts.place],
        ...(facts.endTime ? [["end time", facts.endTime]] : []),
        ...(facts.link ? [["link", facts.link]] : []),
      ]) {
        expect(`${label} should hold the ${fact} "${value}"`, text.includes(value));
      }
      const times = new Set(text.match(/\b\d{2}:\d{2}\b/g) ?? []);
      expect(
        `${label} must not hold another time`,
        [...times].every((t) => t === facts.startTime || t === facts.endTime),
      );
      const links = text.match(/https?:\/\/\S+/g) ?? [];
      expect(
        `${label} must not hold another link`,
        links.every((l) => l === facts.link),
      );
      expect(`${label} must not hold empty values`, !/\b(undefined|null|NaN)\b/.test(text));
    }
  }

  return { total, passed, samples: samples.length, problems };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const result = helperCheck();
  console.log(
    `Event helper: ${result.passed} of ${result.total} checks correct on ${result.samples} samples (ours, unconfirmed)`,
  );
  for (const p of result.problems) console.log(`  WRONG  ${p}`);
  process.exit(result.problems.length === 0 ? 0 : 1);
}
