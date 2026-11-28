// Check: no secret database key anywhere it could be published.
// The publishable (or old "anon") key is meant to be public. A secret (or
// "service_role") key ignores every database rule and must never leave Supabase.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join, relative } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
// .env.local is not committed; the build refuses a secret key there (next.config.ts).
const PLACES = ["src", "public", "supabase", ".github", ".env.example", "APP.md", "SUPABASE.md"];

export function findSecretKeys(text) {
  const found = [];
  if (/sb_secret_[A-Za-z0-9_-]{10,}/.test(text)) found.push("a Supabase secret key");
  for (const [, payload] of text.matchAll(/eyJ[A-Za-z0-9_-]+\.(eyJ[A-Za-z0-9_-]+)\.[A-Za-z0-9_-]+/g)) {
    if (Buffer.from(payload, "base64url").toString().includes('"service_role"')) {
      found.push("a Supabase service_role key");
    }
  }
  return found;
}

export function filesUnder(path) {
  if (!existsSync(path)) return [];
  if (!statSync(path).isDirectory()) return [path];
  return readdirSync(path).flatMap((name) => filesUnder(join(path, name)));
}

export function secretCheck() {
  const files = PLACES.flatMap((place) => filesUnder(join(root, place)));
  const problems = files.flatMap((file) =>
    findSecretKeys(readFileSync(file, "utf8")).map(
      (what) => `${relative(root, file)}: holds ${what}. Remove it and replace the key.`,
    ),
  );
  if (files.length === 0) problems.push("no files were found to look through.");
  return { files: files.length, problems };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const result = secretCheck();
  console.log(`Secret keys: ${result.files} files read, ${result.problems.length} problems`);
  for (const p of result.problems) console.log(`  SECRET ${p}`);
  process.exit(result.problems.length === 0 ? 0 : 1);
}
