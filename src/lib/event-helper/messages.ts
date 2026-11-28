// The event helper's templates. They hold only the five facts given to them: a
// fact that is not there leaves its line out. Nothing is sent; people copy them.
import { formatDate, formatTimeRange } from "../core/dates.ts";

export interface EventFacts {
  title: string;
  date: string;
  startTime: string;
  endTime: string | null;
  place: string;
  link: string | null;
}

export interface Messages {
  whatsapp: string;
  email: { subject: string; body: string };
  caption: string;
}

export function writeMessages(facts: EventFacts): Messages {
  const date = formatDate(facts.date);
  const time = formatTimeRange(facts.startTime, facts.endTime);
  const details = [`Date: ${date}`, `Time: ${time} (Nuremberg time)`, `Place: ${facts.place}`];
  const link = facts.link ? [`Link: ${facts.link}`] : [];

  return {
    // *stars* are bold in WhatsApp.
    whatsapp: [`*${facts.title}*`, "", ...details, ...link].join("\n"),
    email: {
      subject: `Invitation: ${facts.title}, ${date}`,
      body: ["Hello,", "", `you are invited to ${facts.title}.`, "", ...details, ...link, "", "START Hub (demo)"].join(
        "\n",
      ),
    },
    caption: [facts.title, `${date}, ${time} (Nuremberg time)`, facts.place, ...(facts.link ? [facts.link] : [])].join(
      "\n",
    ),
  };
}
