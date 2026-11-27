// Runs every check. This one command is what the hook and the pipeline both call,
// so "it passed on my laptop" and "it passed in the pipeline" mean the same thing.
import { fileURLToPath } from "node:url";
import { runCases } from "./run-cases.mjs";
import { slopScan } from "./slop-scan.mjs";

export function runAll() {
  const cases = runCases();
  const scan = slopScan();
  const lines = [
    `Real cases: ${cases.passed} of ${cases.total} correct`,
    ...cases.problems.map((p) => `  WRONG  ${p}`),
    `Slop scan: ${scan.files} files read, ${scan.problems.length} problems`,
    ...scan.problems.map((p) => `  SLOP   ${p}`),
  ];
  const ok = cases.problems.length === 0 && scan.problems.length === 0;
  lines.push(ok ? "RESULT: all checks passed" : "RESULT: checks FAILED. Not done yet.");
  return { ok, report: lines.join("\n") };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const result = runAll();
  console.log(result.report);
  process.exit(result.ok ? 0 : 1);
}
