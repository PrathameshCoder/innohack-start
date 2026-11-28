// Check: calendar entries are at the right moment in Europe/Berlin.
// The expected UTC times below were worked out by hand: Berlin is UTC+1 in winter
// and UTC+2 in summer (from the last Sunday of March to the last Sunday of
// October; in 2027 that is 28 March to 31 October). Our own samples, unconfirmed.
import { fileURLToPath } from "node:url";
import { googleCalendarUrl, icsFile } from "../src/lib/calendar/calendar.ts";

// label, date, start, end, expected DTSTART, expected DTEND
const TIMES = [
  ["a winter day", "2026-12-05", "09:30", "11:00", "20261205T083000Z", "20261205T100000Z"],
  ["a summer day", "2027-07-15", "18:00", "20:00", "20270715T160000Z", "20270715T180000Z"],
  ["the day before summer time", "2027-03-27", "18:00", "19:00", "20270327T170000Z", "20270327T180000Z"],
  ["the first day of summer time", "2027-03-28", "18:00", "19:00", "20270328T160000Z", "20270328T170000Z"],
  ["the last day of summer time", "2027-10-30", "18:00", "19:00", "20271030T160000Z", "20271030T170000Z"],
  ["the first day back on winter time", "2027-10-31", "18:00", "19:00", "20271031T170000Z", "20271031T180000Z"],
  ["just after midnight on New Year", "2027-01-01", "00:30", "02:00", "20261231T233000Z", "20270101T010000Z"],
  [
    "a night that crosses the spring clock change",
    "2027-03-28",
    "01:00",
    "04:00",
    "20270328T000000Z",
    "20270328T020000Z",
  ],
  ["an event without an end time", "2026-12-15", "19:00", null, "20261215T180000Z", null],
];

const NOW = new Date("2026-11-28T12:00:00Z");
const sample = (change = {}) => ({
  id: "e-check",
  title: "Pitch, Practice; Night \\ Teil 2",
  date: "2026-12-10",
  startTime: "18:00",
  endTime: "20:30",
  place: "Sample Room B, Nürnberg",
  link: "https://start-hub.invalid/pitch-night",
  description:
    "Line one.\nLine two, with a very long sentence that has to be folded over several lines ü ü ü ü ü ü ü ü.",
  ...change,
});

// An .ics file as a list of unfolded lines, and one value by its name.
const unfold = (text) => text.replace(/\r\n /g, "").split("\r\n").filter(Boolean);
const value = (lines, name) => lines.find((l) => l.startsWith(`${name}:`))?.slice(name.length + 1) ?? null;
const unescapeText = (text) => text.replace(/\\(\\|;|,|n)/g, (_, c) => (c === "n" ? "\n" : c));

// tools: the writers under test. The self-test passes broken ones on purpose.
export function calendarCheck(tools = {}) {
  const ics = tools.ics ?? icsFile;
  const google = tools.google ?? googleCalendarUrl;
  const problems = [];
  let total = 0;
  let passed = 0;
  const expect = (name, ok) => {
    total += 1;
    if (ok) passed += 1;
    else problems.push(name);
  };

  // The same results whatever time zone the device is set to.
  const before = process.env.TZ;
  try {
    // Minutes behind UTC on 1 January, to be sure the switch really happened.
    for (const [zone, behind] of [
      ["Europe/Berlin", -60],
      ["America/Los_Angeles", 480],
      ["Asia/Kolkata", -330],
    ]) {
      process.env.TZ = zone;
      expect(`the check should really run in ${zone}`, new Date("2027-01-01T12:00:00Z").getTimezoneOffset() === behind);
      for (const [label, date, startTime, endTime, start, end] of TIMES) {
        const event = sample({ date, startTime, endTime });
        const lines = unfold(ics(event, NOW));
        const where = `${label} (device in ${zone})`;
        expect(
          `${where}: the file should start at ${start}, not ${value(lines, "DTSTART")}`,
          value(lines, "DTSTART") === start,
        );
        expect(`${where}: the file should end at ${end}, not ${value(lines, "DTEND")}`, value(lines, "DTEND") === end);

        // Google gets Berlin clock times and is told they are Berlin times.
        const url = new URL(google(event));
        const clock = (time) => `${date.replaceAll("-", "")}T${time.replace(":", "")}00`;
        const dates = `${clock(startTime)}/${clock(endTime ?? startTime)}`;
        expect(`${where}: the Google link should say ${dates}`, url.searchParams.get("dates") === dates);
        expect(`${where}: the Google link should name Europe/Berlin`, url.searchParams.get("ctz") === "Europe/Berlin");
      }
    }
  } finally {
    if (before === undefined) delete process.env.TZ;
    else process.env.TZ = before;
  }

  const event = sample();
  const url = new URL(google(event));
  expect(
    "the Google link should open Google Calendar's new event page",
    url.origin === "https://calendar.google.com" && url.searchParams.get("action") === "TEMPLATE",
  );
  expect("the Google link should hold the title", url.searchParams.get("text") === event.title);
  expect("the Google link should hold the place", url.searchParams.get("location") === event.place);
  expect("the Google link should hold the event link", url.searchParams.get("details")?.includes(event.link) === true);

  const file = ics(event, NOW);
  const lines = unfold(file);
  expect(
    "the file should be one event in one calendar",
    lines[0] === "BEGIN:VCALENDAR" &&
      lines.at(-1) === "END:VCALENDAR" &&
      lines.filter((l) => l === "BEGIN:VEVENT").length === 1,
  );
  expect("the file should use CRLF line ends only", !/(?<!\r)\n/.test(file));
  expect(
    "no line may be longer than 75 bytes",
    file.split("\r\n").every((line) => Buffer.byteLength(line) <= 75),
  );
  expect(
    "the file should have an id and a time stamp",
    Boolean(value(lines, "UID")) && value(lines, "DTSTAMP") === "20261128T120000Z",
  );
  expect("the file should hold the title", unescapeText(value(lines, "SUMMARY") ?? "") === event.title);
  expect("the file should hold the place", unescapeText(value(lines, "LOCATION") ?? "") === event.place);
  expect("the file should hold the link", value(lines, "URL") === event.link);
  expect(
    "the file should hold the description",
    unescapeText(value(lines, "DESCRIPTION") ?? "").includes(event.description),
  );

  const bare = unfold(ics(sample({ link: null, endTime: null, description: "" }), NOW));
  expect("without a link the file must not hold one", value(bare, "URL") === null);
  expect(
    "without an end time the file should say so",
    value(bare, "DESCRIPTION")?.includes("No end time was given") === true,
  );

  const hostile = unfold(ics(sample({ title: "A\r\nEND:VEVENT\r\nBEGIN:VEVENT\nSUMMARY:B" }), NOW));
  expect(
    "text in a title must not be able to add lines to the file",
    hostile.filter((l) => l === "END:VEVENT").length === 1 &&
      hostile.filter((l) => l.startsWith("SUMMARY:")).length === 1,
  );

  return { total, passed, problems };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const result = calendarCheck();
  console.log(`Calendar: ${result.passed} of ${result.total} checks correct in Europe/Berlin`);
  for (const p of result.problems) console.log(`  WRONG  ${p}`);
  process.exit(result.problems.length === 0 ? 0 : 1);
}
