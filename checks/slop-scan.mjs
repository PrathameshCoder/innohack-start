// Check 2: the slop scan.
// Looks through everything a customer could see (the site folder) for text that
// looks finished but is not: filler, leftovers and unfinished markers.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join, relative } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

const MARKERS = [
  { pattern: /lorem ipsum/i, why: "filler text" },
  { pattern: /\bTODO\b/, why: "unfinished marker" },
  { pattern: /\bTBD\b/, why: "unfinished marker" },
  { pattern: /\bFIXME\b/, why: "unfinished marker" },
  { pattern: /\bXXX\b/, why: "unfinished marker" },
  { pattern: /your (text|name|company) here/i, why: "template leftover" },
  { pattern: /as an ai (language )?model/i, why: "chatbot leftover" },
  { pattern: /coming soon/i, why: "promise instead of a feature" },
  { pattern: /example\.com/i, why: "example address left in" },
];

function filesIn(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? filesIn(path) : [path];
  });
}

export function slopScan() {
  const problems = [];
  const files = filesIn(join(root, "site")).filter((f) => /\.(html|js|css|json|md|txt)$/.test(f));
  for (const file of files) {
    const lines = readFileSync(file, "utf8").split("\n");
    lines.forEach((line, i) => {
      for (const marker of MARKERS) {
        if (marker.pattern.test(line)) {
          problems.push(`${relative(root, file)} line ${i + 1}: ${marker.why} ("${line.trim().slice(0, 60)}")`);
        }
      }
    });
  }
  return { files: files.length, problems };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const result = slopScan();
  console.log(`Slop scan: ${result.files} files read, ${result.problems.length} problems`);
  for (const p of result.problems) console.log(`  SLOP   ${p}`);
  process.exit(result.problems.length === 0 ? 0 : 1);
}
