// Check 1: the real cases.
// Runs every case in cases/cases.json through the business rules and compares
// the result with the answer the business owner confirmed.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { quote } from "../site/quote.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

export function runCases() {
  const problems = [];
  let cases;
  try {
    cases = JSON.parse(readFileSync(join(root, "cases", "cases.json"), "utf8"));
  } catch (error) {
    return { passed: 0, total: 0, problems: [`cases/cases.json cannot be read: ${error.message}`] };
  }
  if (!Array.isArray(cases) || cases.length === 0) {
    return { passed: 0, total: 0, problems: ["cases/cases.json has no cases. A helper with no cases is unchecked."] };
  }

  let passed = 0;
  cases.forEach((c, index) => {
    const label = c.name || `case ${index + 1}`;
    if (!c.confirmedBy || String(c.confirmedBy).trim() === "") {
      problems.push(`${label}: "confirmedBy" is empty. Who in the business confirmed this answer?`);
      return;
    }
    if (!c.expected || Object.keys(c.expected).length === 0) {
      problems.push(`${label}: "expected" is empty. What is the right answer?`);
      return;
    }
    let actual;
    try {
      actual = quote(c.input);
    } catch (error) {
      problems.push(`${label}: the helper stopped with an error: ${error.message}`);
      return;
    }
    const wrong = Object.entries(c.expected).filter(([key, want]) => actual[key] !== want);
    if (wrong.length === 0) {
      passed += 1;
    } else {
      for (const [key, want] of wrong) {
        problems.push(`${label}: ${key} should be ${want}, the helper says ${actual[key]}`);
      }
    }
  });
  return { passed, total: cases.length, problems };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const result = runCases();
  console.log(`Real cases: ${result.passed} of ${result.total} correct`);
  for (const p of result.problems) console.log(`  WRONG  ${p}`);
  process.exit(result.problems.length === 0 ? 0 : 1);
}
