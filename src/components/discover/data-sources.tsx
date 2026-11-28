// Credit to the providers, and how fresh their events are.

import { SOURCES, type Feed } from "@/lib/discovery/domain/event";

export const when = (stamp: string) =>
  new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short" }).format(new Date(stamp));

export function DataSources({ feed }: { feed: Feed }) {
  return (
    <section aria-label="Data sources" className="space-y-2 border-t pt-6 text-sm text-muted-foreground">
      <p className="font-semibold text-foreground">Where these events come from</p>
      <ul className="space-y-1">
        {feed.sources.map((status) => (
          <li key={status.source}>
            <a
              href={SOURCES[status.source].home}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-foreground underline underline-offset-2"
            >
              {SOURCES[status.source].name}
            </a>
            : {status.published} upcoming. {SOURCES[status.source].credit}
          </li>
        ))}
      </ul>
      <p>
        Positions of cities without coordinates are approximate and ©{" "}
        <a
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
          rel="noopener noreferrer"
          className="underline underline-offset-2"
        >
          OpenStreetMap contributors
        </a>
        . Last updated {when(feed.generatedAt)}; refreshed about every six hours. Check details with the organiser
        before you go.
      </p>
    </section>
  );
}
