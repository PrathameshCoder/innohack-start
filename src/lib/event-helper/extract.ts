// The event helper's reader. Plain code, no AI: it finds title, date, time, place
// and link in pasted notes. It never fills in what the notes do not say. Anything
// missing or doubtful is flagged for a person to decide. Swap this file to use a
// different reader; the screens only need extractEvent().
import { berlinToday, formatDate } from "../core/dates.ts";

export const FACTS = ["title", "date", "startTime", "endTime", "place", "link"] as const;
export type FactName = (typeof FACTS)[number];

// "missing": needed and not there. "unclear": a person must check or decide.
// "optional": not there, and the event can go without it.
export type Flag = "missing" | "unclear" | "optional";

export interface Issue {
  fact: FactName;
  flag: Flag;
  message: string;
}

export interface Extraction {
  facts: Record<FactName, string | null>;
  issues: Issue[];
}

// Shown to the person using the helper.
export const SUPPORTED_FORMATS: [string, string][] = [
  ["Labelled lines", "Title, Date, Time, When, Place, Where, Link (or Titel, Datum, Uhrzeit, Zeit, Wann, Ort, Wo)"],
  ["Title without a label", "The first line, unless it is a greeting or holds a date, time or link"],
  ["Dates", "2026-12-03, 03.12.2026, 3 December 2026, December 3, 2026, 3. Dezember 2026"],
  ["Times", "18:00, 18:00-20:00, 6 pm, 6-8 pm, 18 Uhr, 18.00 Uhr"],
  ["Place", "Only from a labelled line. It is never guessed from the text"],
  ["Link", "Starting with https:// or http://"],
];

type Label = "title" | "date" | "time" | "when" | "end" | "place" | "link";

const LABELS: Record<string, Label> = {
  title: "title",
  titel: "title",
  event: "title",
  veranstaltung: "title",
  date: "date",
  datum: "date",
  time: "time",
  start: "time",
  uhrzeit: "time",
  zeit: "time",
  beginn: "time",
  when: "when",
  wann: "when",
  end: "end",
  ende: "end",
  place: "place",
  location: "place",
  venue: "place",
  where: "place",
  ort: "place",
  wo: "place",
  raum: "place",
  link: "link",
  url: "link",
  registration: "link",
  anmeldung: "link",
  "sign up": "link",
  signup: "link",
};

const MONTHS: Record<string, number> = {
  january: 1,
  januar: 1,
  jan: 1,
  february: 2,
  februar: 2,
  feb: 2,
  march: 3,
  märz: 3,
  maerz: 3,
  mar: 3,
  april: 4,
  apr: 4,
  may: 5,
  mai: 5,
  june: 6,
  juni: 6,
  jun: 6,
  july: 7,
  juli: 7,
  jul: 7,
  august: 8,
  aug: 8,
  september: 9,
  sept: 9,
  sep: 9,
  october: 10,
  oktober: 10,
  oct: 10,
  okt: 10,
  november: 11,
  nov: 11,
  december: 12,
  dezember: 12,
  dec: 12,
  dez: 12,
};
const MONTH = Object.keys(MONTHS)
  .sort((a, b) => b.length - a.length)
  .join("|");
const NOT_LETTER = "(?![a-zäöüß])";

const WEEKDAYS: Record<string, number> = {
  sunday: 0,
  sonntag: 0,
  monday: 1,
  montag: 1,
  tuesday: 2,
  dienstag: 2,
  wednesday: 3,
  mittwoch: 3,
  thursday: 4,
  donnerstag: 4,
  friday: 5,
  freitag: 5,
  saturday: 6,
  samstag: 6,
  sonnabend: 6,
};
const WEEKDAY = new RegExp(`(${Object.keys(WEEKDAYS).join("|")})`, "gi");

const RELATIVE =
  /(?<![a-zäöü])(today|tonight|tomorrow|heute|morgen|(?:next|this|coming) (?:week|\w+day)|(?:nächste[nrs]?|kommende[nrs]?|diese[nrs]?) \w+|\w+day|montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag)(?![a-zäöü])/i;
const APPROXIMATE = /(?<![a-zäöü])(ca\.|circa|around|about|approx\.?|gegen|ungefähr|c\.t\.)|\d\s*ish\b/i;
const GREETING = /^(hi|hello|hey|dear|hallo|liebe[rs]?|moin|servus|good (morning|evening))(?![a-zäöü])/i;
const NOT_KNOWN =
  /^(tba|tb[ad]|to be (announced|confirmed|decided)|unknown|noch offen|folgt|wird noch bekannt ?gegeben|-+)\.?$/i;
const URL_PATTERN = /\bhttps?:\/\/[^\s<>"]+/gi;

interface Line {
  label: Label | null;
  text: string; // without the label
}

function readLines(notes: string): Line[] {
  return notes
    .split(/\r?\n/)
    .map((raw) =>
      raw
        .replace(/\*/g, "")
        .replace(/^\s*[-•>]\s+/, "")
        .trim(),
    )
    .filter(Boolean)
    .map((text) => {
      const match = /^([A-Za-zÄÖÜäöü][A-Za-zÄÖÜäöü ]{0,18}?)\s*:\s*(.*)$/.exec(text);
      const label = match ? LABELS[match[1].toLowerCase()] : undefined;
      return label && match ? { label, text: match[2].trim() } : { label: null, text };
    });
}

// ---------------------------------------------------------------- dates

type DateProblem = "no-year" | "short-year" | "slash" | "no-such-day";
interface DateFound {
  iso: string | null;
  problem?: DateProblem;
  dayMonth?: string;
  line: string;
}

function toIso(year: number, month: number, day: number): string | null {
  const iso = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  const check = new Date(`${iso}T00:00:00Z`);
  return !Number.isNaN(check.getTime()) && check.toISOString().startsWith(iso) ? iso : null;
}

// Returns the dates in a line and the line with them taken out, so that their
// digits are not read as times.
function takeDates(line: string): { found: DateFound[]; rest: string } {
  const found: DateFound[] = [];
  // "24/7" means "always", not a date.
  let rest = line.replace(URL_PATTERN, " ").replace(/(?<!\d)24\/7(?![\d/])/g, " ");
  const take = (pattern: RegExp, read: (m: RegExpMatchArray) => Omit<DateFound, "line">) => {
    rest = rest.replace(pattern, (...args) => {
      found.push({ ...read(args.slice(0, -2) as unknown as RegExpMatchArray), line });
      return " ";
    });
  };
  const full = (year: string | undefined, month: number, day: number): Omit<DateFound, "line"> => {
    const dayMonth = `${day}.${month}.`;
    if (!year) return { iso: null, problem: "no-year", dayMonth };
    if (year.length !== 4) return { iso: null, problem: "short-year", dayMonth };
    const iso = toIso(Number(year), month, day);
    return iso ? { iso, dayMonth } : { iso: null, problem: "no-such-day", dayMonth };
  };

  take(/(?<!\d)(\d{4})-(\d{2})-(\d{2})(?!\d)/g, (m) => full(m[1], Number(m[2]), Number(m[3])));
  take(/(?<![\d.])(\d{1,2})\.(\d{1,2})\.(\d{4}|\d{2})?(?!\d)/g, (m) => full(m[3], Number(m[2]), Number(m[1])));
  take(/(?<![\d/])\d{1,2}\/\d{1,2}(?:\/\d{2,4})?(?![\d/])/g, () => ({ iso: null, problem: "slash" }));
  take(
    new RegExp(
      `(?<![\\d.:])(\\d{1,2})(?:st|nd|rd|th|\\.)?\\s*(?:of\\s+)?(${MONTH})${NOT_LETTER}\\.?(?:\\s*,?\\s*(\\d{4}))?`,
      "gi",
    ),
    (m) => full(m[3], MONTHS[m[2].toLowerCase()], Number(m[1])),
  );
  take(
    new RegExp(
      `(?<![a-zäöü])(${MONTH})${NOT_LETTER}\\.?\\s+(\\d{1,2})(?!\\d|:|\\.\\d)(?:st|nd|rd|th)?(?:\\s*,?\\s*(\\d{4}))?`,
      "gi",
    ),
    (m) => full(m[3], MONTHS[m[1].toLowerCase()], Number(m[2])),
  );
  return { found, rest };
}

const DATE_PROBLEMS: Record<DateProblem, string> = {
  "no-year": "The date has no year. Choose the full date.",
  "short-year": "Write the year with four digits, or choose the date.",
  slash: "A date with slashes can be read two ways (day or month first). Choose the date.",
  "no-such-day": "The notes name a day that does not exist. Choose the date.",
};

const WEEKDAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function readDate(lines: string[], today: string): { value: string | null; issue?: [Flag, string] } {
  const found = lines.flatMap((line) => takeDates(line).found);
  const days = [...new Set(found.flatMap((f) => (f.iso ? [f.iso] : [])))];
  const unfinished = found.filter((f) => !f.iso);

  if (days.length > 1) {
    return { value: null, issue: ["unclear", `Several dates: ${days.map(formatDate).join(" and ")}. Choose one.`] };
  }
  if (days.length === 1) {
    const [day] = days;
    const first = found.find((f) => f.iso === day) as DateFound;
    if (unfinished.some((f) => f.dayMonth !== first.dayMonth)) {
      return { value: null, issue: ["unclear", "The notes mention more than one date. Choose the date."] };
    }
    const weekday = new Date(`${day}T00:00:00Z`).getUTCDay();
    const named = [...first.line.matchAll(WEEKDAY)].map((m) => WEEKDAYS[m[1].toLowerCase()]);
    if (named.length > 0 && !named.includes(weekday)) {
      return {
        value: null,
        issue: [
          "unclear",
          `The notes say ${WEEKDAY_NAMES[named[0]]}, but ${formatDate(day)} is a ${WEEKDAY_NAMES[weekday]}. Choose the right date.`,
        ],
      };
    }
    if (day < today) return { value: day, issue: ["unclear", "This date is in the past. Check it."] };
    return { value: day };
  }
  if (unfinished.length > 0) {
    return { value: null, issue: ["unclear", DATE_PROBLEMS[unfinished[0].problem as DateProblem]] };
  }
  const relative = lines.map((line) => RELATIVE.exec(line)?.[1]).find(Boolean);
  if (relative) return { value: null, issue: ["unclear", `“${relative}” is not a date. Choose the date.`] };
  return { value: null, issue: ["missing", "No date found."] };
}

// ---------------------------------------------------------------- times

interface TimeFound {
  start: string;
  end: string | null;
  doubt: string | null;
}

const ONE_TIME = "(\\d{1,2})(?:([:.])(\\d{2}))?\\s*(?:(a\\.?m\\.?|p\\.?m\\.?|uhr)(?![a-zäöü]))?";
const TIMES = new RegExp(`(?<![\\d.:])${ONE_TIME}(?:\\s*(?:-|–|—|to|bis|until)\\s*${ONE_TIME})?(?![\\d:])`, "gi");

function clock(hourText: string, minuteText: string | undefined, suffix: string | undefined): string | null {
  let hour = Number(hourText);
  const minute = Number(minuteText ?? 0);
  const half = suffix?.toLowerCase().replace(/\./g, "");
  if (half === "am" || half === "pm") {
    if (hour < 1 || hour > 12) return null;
    hour = (hour % 12) + (half === "pm" ? 12 : 0);
  }
  if (hour > 23 || minute > 59) return null;
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

function takeTimes(line: string): TimeFound[] {
  const found: TimeFound[] = [];
  for (const m of takeDates(line).rest.matchAll(TIMES)) {
    const [, h1, sep1, m1, s1, h2, sep2, m2, s2] = m;
    const isRange = h2 !== undefined;
    // A bare number is not a time. "9.30" counts only next to "Uhr", am or pm.
    if (!(sep1 === ":" || sep2 === ":" || s1 || s2)) continue;
    const endSuffix = s2 ?? (isRange ? s1 : undefined);
    let start = clock(h1, m1, s1 ?? s2);
    const end = isRange ? clock(h2, m2, endSuffix) : null;
    // "11-1 pm" starts in the morning.
    if (isRange && !s1 && /^p/i.test(s2 ?? "") && start && end && start > end) start = clock(h1, m1, "am");
    if (!start) continue;
    const doubt =
      !s1 && !s2 && /^[1-7]$/.test(h1)
        ? `“${m[0].trim()}” is read as the morning. Check it, or write it as 18:00 or 6 pm.`
        : null;
    found.push({ start, end, doubt });
  }
  return found;
}

// ---------------------------------------------------------------- the whole thing

const unique = (values: string[]) => [...new Set(values)];

export function extractEvent(notes: string, today: string = berlinToday()): Extraction {
  const lines = readLines(notes);
  const facts: Extraction["facts"] = {
    title: null,
    date: null,
    startTime: null,
    endTime: null,
    place: null,
    link: null,
  };
  const issues: Issue[] = [];
  const flag = (fact: FactName, kind: Flag, message: string) => issues.push({ fact, flag: kind, message });

  const labelled = (...labels: Label[]) =>
    lines.filter((l) => l.label && labels.includes(l.label) && l.text).map((l) => l.text);
  const free = lines.filter((l) => !l.label).map((l) => l.text);

  // Title
  const titles = unique(labelled("title"));
  const first = lines[0];
  if (titles.length === 1 && titles[0].length <= 120) facts.title = titles[0];
  else if (titles.length > 0)
    flag("title", "unclear", "More than one title, or a title that is too long. Write the title.");
  else if (
    first &&
    !first.label &&
    first.text.length <= 120 &&
    !GREETING.test(first.text) &&
    takeDates(first.text).found.length === 0 &&
    takeTimes(first.text).length === 0 &&
    !first.text.match(URL_PATTERN)
  ) {
    facts.title = first.text.replace(/[:.,]+$/, "");
    flag("title", "unclear", "Taken from the first line. Check it.");
  } else flag("title", "missing", "No title found. Add a line like “Title: …”.");

  // Date: labelled lines win over the rest of the text.
  const dateLines = labelled("date", "when");
  const date = readDate(dateLines.length > 0 ? dateLines : free, today);
  facts.date = date.value;
  if (date.issue) flag("date", ...date.issue);

  // Time
  const timeLines = labelled("time", "when");
  // Without a time line, a time may sit in the date line or in the running text.
  const searched = timeLines.length > 0 ? timeLines : [...free, ...labelled("date")];
  const times = searched.flatMap(takeTimes);
  const starts = unique(times.map((t) => t.start));
  const ends = unique([
    ...times.flatMap((t) => (t.end ? [t.end] : [])),
    ...labelled("end")
      .flatMap(takeTimes)
      .map((t) => t.start),
  ]);
  if (starts.length > 1) {
    flag("startTime", "unclear", `Several times: ${starts.join(" and ")}. Choose the start time.`);
  } else if (starts.length === 1) {
    [facts.startTime] = starts;
    const doubt = times.find((t) => t.doubt)?.doubt;
    if (searched.some((line) => takeTimes(line).length > 0 && APPROXIMATE.test(line))) {
      flag("startTime", "unclear", "The time is only approximate. Check it.");
    } else if (doubt) flag("startTime", "unclear", doubt);

    if (ends.length > 1) flag("endTime", "unclear", "Several end times. Choose one or leave it empty.");
    else if (ends.length === 1 && ends[0] > starts[0]) [facts.endTime] = ends;
    else if (ends.length === 1) flag("endTime", "unclear", "The end time is not after the start time.");
    else flag("endTime", "optional", "No end time given.");
  } else if (labelled("time").some((line) => /\d/.test(line))) {
    flag("startTime", "unclear", "The time cannot be read. Write it as 18:00, 6 pm or 18 Uhr.");
  } else flag("startTime", "missing", "No start time found.");

  // Place: only from a labelled line.
  const places = unique(labelled("place"));
  if (places.length === 0) flag("place", "missing", "No place found. Add a line like “Place: …”.");
  else if (places.length > 1) flag("place", "unclear", "Several places. Write the place.");
  else if (NOT_KNOWN.test(places[0]) || /\?| or | oder /i.test(places[0]) || places[0].length > 200) {
    flag("place", "unclear", `The place is not settled (“${places[0].slice(0, 60)}”). Write the place.`);
  } else [facts.place] = places;

  // Link
  const urls = (texts: string[]) =>
    unique(texts.flatMap((text) => text.match(URL_PATTERN) ?? []).map((url) => url.replace(/[.,;:!?)\]]+$/, "")));
  const named = urls(labelled("link"));
  const links = named.length > 0 ? named : urls(lines.map((l) => l.text));
  if (links.length === 1) [facts.link] = links;
  else if (links.length > 1) flag("link", "unclear", "Several links. Paste the right one or leave it empty.");
  else if (labelled("link").length > 0 || /(?<![\w/])www\.\w/i.test(notes)) {
    flag("link", "unclear", "A link must start with https:// or http://.");
  } else flag("link", "optional", "No link given.");

  issues.sort((a, b) => FACTS.indexOf(a.fact) - FACTS.indexOf(b.fact));
  return { facts, issues };
}
