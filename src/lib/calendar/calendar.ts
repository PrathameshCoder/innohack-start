// Calendar entries for an event: a "Add to Google Calendar" link and an .ics file.
// No sign-in and no calendar service is called by the app. Event times are
// Europe/Berlin wall-clock times; nothing here depends on the device's time zone.
import { TIME_ZONE } from "../core/dates.ts";

export interface CalendarEvent {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:MM
  endTime: string | null;
  place: string;
  link: string | null;
  description: string;
}

// How far Berlin is ahead of UTC at a given moment, in milliseconds.
function berlinOffset(moment: number): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: TIME_ZONE,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(new Date(moment));
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  const wall = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  return wall - moment;
}

// The moment at which clocks in Berlin show this date and time. Follows summer time.
export function berlinToUtc(date: string, time: string): Date {
  const wall = Date.parse(`${date}T${time}:00Z`);
  if (Number.isNaN(wall)) throw new Error(`Not a date and time: ${date} ${time}`);
  // Guess with the offset near that time, then correct once for a clock change.
  const guess = wall - berlinOffset(wall);
  return new Date(wall - berlinOffset(guess));
}

const compact = (date: string, time: string) => `${date.replaceAll("-", "")}T${time.replace(":", "")}00`;
const utcStamp = (moment: Date) => moment.toISOString().replace(/[-:]|\.\d{3}/g, "");

function notes(event: CalendarEvent): string {
  return [event.description, event.link ? `Link: ${event.link}` : "", event.endTime ? "" : "No end time was given."]
    .filter(Boolean)
    .join("\n");
}

// Without an end time, the entry starts and ends at the start time. None is made up.
export function googleCalendarUrl(event: CalendarEvent): string {
  const start = compact(event.date, event.startTime);
  const end = compact(event.date, event.endTime ?? event.startTime);
  const query = new URLSearchParams({
    action: "TEMPLATE",
    text: event.title,
    dates: `${start}/${end}`,
    ctz: TIME_ZONE,
    location: event.place,
    details: notes(event),
  });
  return `https://calendar.google.com/calendar/render?${query}`;
}

// Text values may not break out of their line.
const escapeText = (value: string) =>
  value
    .replace(/\\/g, "\\\\")
    .replace(/\r\n|\r|\n/g, "\\n")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,");

// Lines longer than 75 bytes continue on the next line, which starts with a space.
function fold(line: string): string {
  const encoder = new TextEncoder();
  const pieces: string[] = [];
  let piece = "";
  let size = 0;
  for (const character of line) {
    const bytes = encoder.encode(character).length;
    if (size + bytes > (pieces.length === 0 ? 75 : 74)) {
      pieces.push(piece);
      piece = "";
      size = 0;
    }
    piece += character;
    size += bytes;
  }
  pieces.push(piece);
  return pieces.join("\r\n ");
}

// Times are written in UTC, which every calendar program reads the same way.
export function icsFile(event: CalendarEvent, now: Date = new Date()): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//START Hub demo//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${event.id.replace(/[^A-Za-z0-9-]/g, "-")}@start-hub.invalid`,
    `DTSTAMP:${utcStamp(now)}`,
    `DTSTART:${utcStamp(berlinToUtc(event.date, event.startTime))}`,
    // An entry with a start and no end finishes when it starts.
    ...(event.endTime ? [`DTEND:${utcStamp(berlinToUtc(event.date, event.endTime))}`] : []),
    `SUMMARY:${escapeText(event.title)}`,
    `LOCATION:${escapeText(event.place)}`,
    ...(notes(event) ? [`DESCRIPTION:${escapeText(notes(event))}`] : []),
    ...(event.link ? [`URL:${event.link.replace(/\s/g, "")}`] : []),
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return `${lines.map(fold).join("\r\n")}\r\n`;
}

export function icsFileName(event: CalendarEvent): string {
  const slug = event.title
    .normalize("NFKD")
    .replace(/[^A-Za-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase()
    .slice(0, 40);
  return `start-hub-${slug || "event"}-${event.date}.ics`;
}
