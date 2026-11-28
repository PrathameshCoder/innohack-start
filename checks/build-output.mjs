// Check: the built app (run after "npm run build"; the pipeline does).
// Every page is there, says "Demo mode", points at the right base path, loads
// nothing from another server, and carries no filler.
import { existsSync, readFileSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join, relative } from "node:path";
import { findSlop } from "./slop-scan.mjs";
import { filesUnder, findSecretKeys } from "./secrets.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const PAGES = [
  "index.html",
  "events/index.html",
  "community/index.html",
  "helper/index.html",
  "pitches/index.html",
  "board/index.html",
  "roles/index.html",
  "discover/index.html",
  "404.html",
];

export function buildCheck(dir = join(root, "out"), basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "") {
  const problems = [];
  const file = (name) => join(dir, ...name.split("/"));
  const isFile = (name) => existsSync(file(name)) && statSync(file(name)).isFile();

  for (const page of PAGES) {
    if (!isFile(page)) {
      problems.push(`${page} was not built. Run "npm run build" first.`);
      continue;
    }
    const html = readFileSync(file(page), "utf8");
    if (!html.includes("Demo mode")) problems.push(`${page}: the "Demo mode" label is missing.`);
    for (const why of findSlop(html)) problems.push(`${page}: ${why}`);
    if (/<script[^>]+src="(https?:)?\/\//i.test(html) || /<link[^>]+href="(https?:)?\/\//i.test(html)) {
      problems.push(`${page}: loads a file from another server.`);
    }
    for (const [, url] of html.matchAll(/(?:src|href)="(\/[^"]*)"/g)) {
      if (!url.startsWith(`${basePath}/`) && url !== basePath) {
        problems.push(`${page}: "${url}" is outside the base path "${basePath}/".`);
      }
    }
    if (!html.includes(`href="${basePath}/manifest.webmanifest"`)) {
      problems.push(`${page}: no link to the app manifest under the base path.`);
    }
  }

  for (const path of filesUnder(dir)) {
    if (!/\.(html|js|json|txt|webmanifest)$/.test(path)) continue;
    for (const what of findSecretKeys(readFileSync(path, "utf8"))) {
      problems.push(`${relative(dir, path)}: the built app holds ${what}. Do not publish it; replace the key.`);
    }
  }

  if (!isFile("sw.js")) problems.push("sw.js was not built.");
  if (existsSync(join(dir, "api"))) problems.push("there is an api folder. This app has no server.");

  if (!isFile("manifest.webmanifest")) {
    problems.push("manifest.webmanifest was not built.");
  } else {
    const manifest = JSON.parse(readFileSync(file("manifest.webmanifest"), "utf8"));
    if (manifest.start_url !== `${basePath}/`) {
      problems.push(`the manifest starts at "${manifest.start_url}", not "${basePath}/".`);
    }
    for (const icon of manifest.icons ?? []) {
      const name = icon.src.slice(basePath.length + 1);
      if (!icon.src.startsWith(`${basePath}/`) || !isFile(name)) {
        problems.push(`the manifest icon "${icon.src}" does not exist.`);
      }
    }
    if (!manifest.icons?.length) problems.push("the manifest has no icons, so the app cannot be installed.");
  }

  return { pages: PAGES.length, problems };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const result = buildCheck();
  console.log(`Built app: ${result.pages} pages looked at, ${result.problems.length} problems`);
  for (const p of result.problems) console.log(`  WRONG  ${p}`);
  console.log(result.problems.length === 0 ? "RESULT: the built app passed" : "RESULT: the built app FAILED");
  process.exit(result.problems.length === 0 ? 0 : 1);
}
