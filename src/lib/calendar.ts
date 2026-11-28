import type { EventItem } from "./core/types";

const escape = (text: string) =>
  text.replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;");
const localStamp = (date: string, time: string) => `${date.replaceAll("-", "")}T${time.replace(":", "")}00`;

export function downloadCalendarEvent(event: EventItem) {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//START Hub//Events//EN",
    "CALSCALE:GREGORIAN",
    "BEGIN:VTIMEZONE",
    "TZID:Europe/Berlin",
    "BEGIN:DAYLIGHT",
    "DTSTART:19700329T020000",
    "RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU",
    "TZOFFSETFROM:+0100",
    "TZOFFSETTO:+0200",
    "END:DAYLIGHT",
    "BEGIN:STANDARD",
    "DTSTART:19701025T030000",
    "RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU",
    "TZOFFSETFROM:+0200",
    "TZOFFSETTO:+0100",
    "END:STANDARD",
    "END:VTIMEZONE",
    "BEGIN:VEVENT",
    `UID:${escape(event.id)}@start-hub.invalid`,
    `DTSTAMP:${new Date()
      .toISOString()
      .replace(/[-:]/g, "")
      .replace(/\.\d{3}/, "")}`,
    `DTSTART;TZID=Europe/Berlin:${localStamp(event.date, event.startTime)}`,
    ...(event.endTime ? [`DTEND;TZID=Europe/Berlin:${localStamp(event.date, event.endTime)}`] : []),
    `SUMMARY:${escape(event.title)}`,
    `DESCRIPTION:${escape(event.description)}`,
    `LOCATION:${escape(event.place)}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  // Fold long lines at UTF-8 character boundaries, as required by iCalendar.
  const encoder = new TextEncoder();
  const folded = lines.map((line) => {
    const parts: string[] = [];
    let part = "";
    for (const character of line) {
      if (encoder.encode(part + character).length > 75) {
        parts.push(part);
        part = " ";
      }
      part += character;
    }
    return [...parts, part].join("\r\n");
  });
  const url = URL.createObjectURL(new Blob([folded.join("\r\n") + "\r\n"], { type: "text/calendar;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `${event.title.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "event"}.ics`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
