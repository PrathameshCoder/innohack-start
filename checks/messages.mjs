// Check: messages say what the event says.
// The confirmation shown after enrolling must carry the event's own title, date,
// time, place and link, and nothing made up where a fact is missing.
// These events are our own samples, not confirmed by START.
import { fileURLToPath } from "node:url";
import { confirmationEmail } from "../src/lib/core/email.ts";
import { createSampleData } from "../src/lib/core/sample-data.ts";

// The expected text is written out by hand, so a formatting mistake is caught too.
const EXPECTED = {
  "e-breakfast": ["Sat, 5 Dec 2026", "09:30–11:00"],
  "e-planning": ["Tue, 15 Dec 2026", "19:00"],
  "e-sprint": ["Sat, 16 Jan 2027", "10:00–17:00"],
};

// write: the message builder under test. The self-test passes a broken one on purpose.
export function messageCheck(write = confirmationEmail) {
  const problems = [];
  let total = 0;
  let passed = 0;
  const expect = (name, ok) => {
    total += 1;
    if (ok) passed += 1;
    else problems.push(name);
  };

  const { events } = createSampleData();
  const to = "participant@start-hub.invalid";
  for (const event of events) {
    const email = write(event, "Toni Sample", to);
    const lines = email.body.split("\n");
    const label = `the email for "${event.title}"`;
    expect(`${label} should go to the person who enrolled`, email.to === to && lines[0] === "Hi Toni Sample,");
    expect(`${label} should name the event in the subject`, email.subject === `You are in: ${event.title}`);
    expect(`${label} should name the event`, lines.includes(`Event: ${event.title}`));
    expect(`${label} should give the place`, lines.includes(`Place: ${event.place}`));
    expect(
      `${label} should give the link only if there is one`,
      event.link ? lines.includes(`Link: ${event.link}`) : !lines.some((l) => l.startsWith("Link:")),
    );
    expect(`${label} must not hold empty values`, !/\b(undefined|null|NaN)\b/.test(email.body));
    const known = EXPECTED[event.id];
    if (known) {
      expect(`${label} should give the date ${known[0]}`, lines.includes(`Date: ${known[0]}`));
      expect(`${label} should give the time ${known[1]}`, lines.includes(`Time: ${known[1]} (Nuremberg time)`));
    }
  }
  for (const id of Object.keys(EXPECTED))
    expect(
      `sample event ${id} is missing`,
      events.some((e) => e.id === id),
    );

  return { total, passed, problems };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const result = messageCheck();
  console.log(`Messages: ${result.passed} of ${result.total} facts match the event`);
  for (const p of result.problems) console.log(`  WRONG  ${p}`);
  process.exit(result.problems.length === 0 ? 0 : 1);
}
