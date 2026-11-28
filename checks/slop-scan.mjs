// Check: the slop scan.
// Looks through everything a customer could see (the app's source and public files,
// and the kit's site folder) for text that looks finished but is not: filler,
// leftovers and unfinished markers.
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

// Returns the reasons a single line counts as slop. Empty list: the line is clean.
export function findSlop(line) {
  return MARKERS.filter((marker) => marker.pattern.test(line)).map((marker) => marker.why);
}

function filesIn(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? filesIn(path) : [path];
  });
}

// Every one of these folders must have something to scan.
export const SCAN_ROOTS = ["site", "src", "public"];
const TEXT_FILE = /\.(html|js|mjs|jsx|ts|tsx|css|json|webmanifest|svg|md|txt)$/;

export function slopScan() {
  const problems = [];
  const files = [];
  for (const name of SCAN_ROOTS) {
    let found = [];
    try {
      found = filesIn(join(root, name)).filter((f) => TEXT_FILE.test(f));
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
    if (found.length === 0) {
      problems.push(`the ${name} folder has no pages to scan. Nothing to check means nothing was checked.`);
    }
    files.push(...found);
  }
  for (const file of files) {
    readFileSync(file, "utf8")
      .split("\n")
      .forEach((line, i) => {
        for (const why of findSlop(line)) {
          problems.push(`${relative(root, file)} line ${i + 1}: ${why} ("${line.trim().slice(0, 60)}")`);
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
