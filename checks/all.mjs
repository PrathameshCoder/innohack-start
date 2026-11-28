// Runs every check. This one command is what the hook and the pipeline both call,
// so "it passed on my laptop" and "it passed in the pipeline" mean the same thing.
// A check that crashes counts as failed: when in doubt, it is not done.
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { spawnSync } from "node:child_process";
import { selfTest } from "./self-test.mjs";
import { runCases } from "./run-cases.mjs";
import { goalposts } from "./goalposts.mjs";
import { slopScan } from "./slop-scan.mjs";
import { permissionCheck } from "./permissions.mjs";
import { demoCheck } from "./demo-data.mjs";
import { secretCheck } from "./secrets.mjs";
import { messageCheck } from "./messages.mjs";
import { helperCheck } from "./event-helper.mjs";
import { calendarCheck } from "./calendar.mjs";
import { featureCheck } from "./features.mjs";
import { voiceCheck } from "./voice.mjs";
import { discoveryCheck } from "./discovery.mjs";

// Checks that wait for something get their own process: the database rules run in a
// real Postgres, the event synchronisation is asynchronous. A crash, a hang or a
// missing package counts as failed.
function ownProcess(file, name) {
  const script = join(dirname(fileURLToPath(import.meta.url)), file);
  const run = spawnSync(process.execPath, [script], { encoding: "utf8", timeout: 90_000 });
  const lines = (run.stdout || "").trim().split("\n").filter(Boolean);
  if (run.status === 0 && lines.length > 0) return { ok: true, lines };
  const why = run.error?.message ?? run.stderr?.split("\n").find((line) => /Error/.test(line)) ?? "";
  if (why || lines.length === 0) {
    const short = why.slice(0, 300);
    lines.push(`  BROKEN the ${name} check did not finish. Run "npm install" first. ${short}`.trimEnd());
  }
  return { ok: false, lines };
}

function safely(name, check, lines) {
  try {
    return check();
  } catch (error) {
    lines.push(`${name}: CRASHED`, `  BROKEN ${error.message}`);
    return null;
  }
}

export function runAll() {
  const lines = [];
  let ok = true;

  const self = safely("Self-test", selfTest, lines);
  if (!self) ok = false;
  else {
    lines.push(self.problems.length === 0 ? "Self-test: the checks can still fail" : "Self-test: FAILED");
    lines.push(...self.problems.map((p) => `  BROKEN ${p}`));
    if (self.problems.length > 0) ok = false;
  }

  const cases = safely("Real cases", runCases, lines);
  if (!cases) ok = false;
  else {
    lines.push(`Real cases: ${cases.passed} of ${cases.total} correct`);
    lines.push(...cases.problems.map((p) => `  WRONG  ${p}`));
    if (cases.problems.length > 0) ok = false;
  }

  const posts = safely("Confirmed answers", goalposts, lines);
  if (!posts) ok = false;
  else {
    lines.push(
      posts.problems.length > 0
        ? "Confirmed answers: CHANGED without a new confirmation"
        : posts.compared
          ? "Confirmed answers: none changed without a new confirmation"
          : `Confirmed answers: not compared (${posts.note})`,
    );
    lines.push(...posts.problems.map((p) => `  MOVED  ${p}`));
    if (posts.problems.length > 0) ok = false;
  }

  const roles = safely("Role permissions", permissionCheck, lines);
  if (!roles) ok = false;
  else {
    lines.push(
      `Role permissions: ${roles.passed} of ${roles.total} as expected (our assumption, not confirmed by START)`,
    );
    lines.push(...roles.problems.map((p) => `  WRONG  ${p}`));
    if (roles.problems.length > 0) ok = false;
  }

  const demo = safely("Demo data", demoCheck, lines);
  if (!demo) ok = false;
  else {
    lines.push(`Demo data: ${demo.passed} of ${demo.total} checks correct`);
    lines.push(...demo.problems.map((p) => `  WRONG  ${p}`));
    if (demo.problems.length > 0) ok = false;
  }

  const messages = safely("Messages", messageCheck, lines);
  if (!messages) ok = false;
  else {
    lines.push(`Messages: ${messages.passed} of ${messages.total} facts match the event`);
    lines.push(...messages.problems.map((p) => `  WRONG  ${p}`));
    if (messages.problems.length > 0) ok = false;
  }

  const helper = safely("Event helper", helperCheck, lines);
  if (!helper) ok = false;
  else {
    lines.push(
      `Event helper: ${helper.passed} of ${helper.total} checks correct on ${helper.samples} samples (ours, unconfirmed)`,
    );
    lines.push(...helper.problems.map((p) => `  WRONG  ${p}`));
    if (helper.problems.length > 0) ok = false;
  }

  const calendar = safely("Calendar", calendarCheck, lines);
  if (!calendar) ok = false;
  else {
    lines.push(`Calendar: ${calendar.passed} of ${calendar.total} checks correct in Europe/Berlin`);
    lines.push(...calendar.problems.map((p) => `  WRONG  ${p}`));
    if (calendar.problems.length > 0) ok = false;
  }

  const features = safely("START features", featureCheck, lines);
  if (!features) ok = false;
  else {
    lines.push(`START features: ${features.passed} of ${features.total} checks correct (our ideas, unconfirmed)`);
    lines.push(...features.problems.map((p) => `  WRONG  ${p}`));
    if (features.problems.length > 0) ok = false;
  }

  const voice = safely("Voice rooms", voiceCheck, lines);
  if (!voice) ok = false;
  else {
    lines.push(`Voice rooms: ${voice.passed} of ${voice.total} setup checks correct (no call is made)`);
    lines.push(...voice.problems.map((p) => `  WRONG  ${p}`));
    if (voice.problems.length > 0) ok = false;
  }

  const discovery = safely("Event discovery", discoveryCheck, lines);
  if (!discovery) ok = false;
  else {
    lines.push(`Event discovery: ${discovery.passed} of ${discovery.total} rule checks correct`);
    lines.push(...discovery.problems.map((p) => `  WRONG  ${p}`));
    if (discovery.problems.length > 0) ok = false;
  }

  const providers = safely("Event sync", () => ownProcess("discovery-sync.mjs", "event sync"), lines);
  if (!providers) ok = false;
  else {
    lines.push(...providers.lines);
    if (!providers.ok) ok = false;
  }

  const database = safely("Database rules", () => ownProcess("database-rules.mjs", "database rules"), lines);
  if (!database) ok = false;
  else {
    lines.push(...database.lines);
    if (!database.ok) ok = false;
  }

  const secrets = safely("Secret keys", secretCheck, lines);
  if (!secrets) ok = false;
  else {
    lines.push(`Secret keys: ${secrets.files} files read, ${secrets.problems.length} problems`);
    lines.push(...secrets.problems.map((p) => `  SECRET ${p}`));
    if (secrets.problems.length > 0) ok = false;
  }

  const scan = safely("Slop scan", slopScan, lines);
  if (!scan) ok = false;
  else {
    lines.push(`Slop scan: ${scan.files} files read, ${scan.problems.length} problems`);
    lines.push(...scan.problems.map((p) => `  SLOP   ${p}`));
    if (scan.problems.length > 0) ok = false;
  }

  lines.push(ok ? "RESULT: all checks passed" : "RESULT: checks FAILED. Not done yet.");
  return { ok, report: lines.join("\n") };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const result = runAll();
  console.log(result.report);
  process.exit(result.ok ? 0 : 1);
}
