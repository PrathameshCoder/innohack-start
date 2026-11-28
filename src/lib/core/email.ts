// The "you are in" message after enrolling. Filled only with the event's own facts.
// The app does not send it: it is shown on screen and labelled as simulated.
import { formatDate, formatTimeRange } from "./dates.ts";
import type { EventItem } from "./types.ts";

export interface Email {
  to: string;
  subject: string;
  body: string;
}

export function confirmationEmail(event: EventItem, name: string, to: string): Email {
  const facts = [
    `Event: ${event.title}`,
    `Date: ${formatDate(event.date)}`,
    `Time: ${formatTimeRange(event.startTime, event.endTime)} (Nuremberg time)`,
    `Place: ${event.place}`,
    ...(event.link ? [`Link: ${event.link}`] : []),
  ];
  return {
    to,
    subject: `You are in: ${event.title}`,
    body: [`Hi ${name},`, "", "you are enrolled for this event.", "", ...facts, "", "START Hub (demo)"].join("\n"),
  };
}
