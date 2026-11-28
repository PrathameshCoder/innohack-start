"use client";

import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { Grid2X2Icon, LayoutListIcon, XIcon } from "lucide-react";
import { Filters, SortSelect, type Change } from "@/components/discover/filters";
import { FoundCard } from "@/components/discover/found-card";
import { EmptyState, PageHeading } from "@/components/states";
import { Button } from "@/components/ui/button";
import { EMPTY_QUERY, discover, page, places as placesOf, type Query } from "@/lib/discovery/application/discover";
import { SOURCES, type Feed } from "@/lib/discovery/domain/event";
import { isUpcoming, plain } from "@/lib/discovery/domain/rules";
import { loadFeed } from "@/lib/discovery/presentation/feed";
import { cn } from "@/lib/utils";

type State =
  { status: "loading" } | { status: "error"; message: string } | { status: "ready"; feed: Feed; now: number };

function Skeletons() {
  return (
    <div role="status" className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
      <span className="sr-only">Loading events</span>
      {[0, 1, 2, 3, 4, 5].map((id) => (
        <div key={id} className="h-80 animate-pulse rounded-2xl bg-muted" />
      ))}
    </div>
  );
}

const when = (stamp: string) =>
  new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short" }).format(new Date(stamp));

function Sources({ feed }: { feed: Feed }) {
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

function Results({ feed, now }: { feed: Feed; now: number }) {
  const [query, setQuery] = useState<Query>(EMPTY_QUERY);
  const [layout, setLayout] = useState<"grid" | "list">("grid");
  const [pages, setPages] = useState(1);

  const upcoming = useMemo(() => feed.events.filter((event) => isUpcoming(event, now)), [feed, now]);
  const places = useMemo(() => placesOf(upcoming), [upcoming]);
  const counts = useMemo(() => {
    const totals = new Map<string, number>();
    for (const event of upcoming) {
      for (const category of event.categories) totals.set(category, (totals.get(category) ?? 0) + 1);
    }
    return totals;
  }, [upcoming]);

  const change: Change = (update) => {
    setPages(1);
    setQuery((current) => ({ ...current, ...update }));
  };

  // With a distance chosen around a city, search around it instead of by its name.
  const asked = useDeferredValue(query);
  const found = useMemo(() => {
    const center =
      !asked.near && asked.city
        ? (places.find((p) => plain(p.city) === plain(asked.city ?? "") && p.country === asked.country)?.point ?? null)
        : null;
    const around = center && (asked.radiusKm || asked.sort === "distance") ? center : null;
    return discover(
      upcoming,
      around
        ? { ...asked, near: around, ...(asked.radiusKm ? { city: null, country: null } : {}) }
        : { ...asked, radiusKm: asked.near ? asked.radiusKm : null },
      now,
    );
  }, [asked, upcoming, places, now]);
  const shown = page(found, pages);
  const filtered = JSON.stringify(query) !== JSON.stringify(EMPTY_QUERY);
  const failing = feed.sources.filter((s) => s.state !== "ok");

  return (
    <div className="space-y-6">
      {failing.map((status) => (
        <p
          key={status.source}
          role="status"
          className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950"
        >
          {SOURCES[status.source].name} could not be fully updated, so some of its events are saved copies
          {status.lastSuccessAt ? ` from ${when(status.lastSuccessAt)}` : " or missing"}.
        </p>
      ))}
      <Filters query={query} change={change} places={places} counts={counts} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-4">
          <p role="status" aria-live="polite" className="text-sm font-semibold">
            {found.length.toLocaleString("en-GB")} {found.length === 1 ? "event" : "events"}
          </p>
          {filtered ? (
            <button
              type="button"
              className="inline-flex items-center gap-1.5 text-sm hover:underline"
              onClick={() => change(EMPTY_QUERY)}
            >
              <XIcon className="size-3.5" />
              Clear filters
            </button>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <SortSelect query={query} change={change} />
          <div className="flex items-center gap-1 rounded-lg border bg-card p-1" role="group" aria-label="Event layout">
            {(["grid", "list"] as const).map((option) => (
              <Button
                key={option}
                variant={layout === option ? "secondary" : "ghost"}
                size="icon"
                className="size-8"
                aria-label={option === "grid" ? "Grid view" : "List view"}
                aria-pressed={layout === option}
                onClick={() => setLayout(option)}
              >
                {option === "grid" ? <Grid2X2Icon className="size-4" /> : <LayoutListIcon className="size-4" />}
              </Button>
            ))}
          </div>
        </div>
      </div>
      {asked.radiusKm && (asked.near || asked.city) && found.length > 0 && found.every((f) => f.distance === null) ? (
        <p role="status" className="rounded-xl bg-secondary p-4 text-sm">
          Nothing listed within {asked.radiusKm} km. These are online events; try a wider distance.
        </p>
      ) : null}
      {found.length > 0 ? (
        <>
          <div className={cn("grid gap-5", layout === "grid" && "sm:grid-cols-2 xl:grid-cols-3")}>
            {shown.map((item) => (
              <FoundCard key={item.event.id} found={item} layout={layout} />
            ))}
          </div>
          {shown.length < found.length ? (
            <div className="flex flex-col items-center gap-2">
              <Button variant="outline" className="h-11 rounded-full px-6" onClick={() => setPages(pages + 1)}>
                Show more events
              </Button>
              <p className="text-xs text-muted-foreground">
                Showing {shown.length} of {found.length.toLocaleString("en-GB")}
              </p>
            </div>
          ) : null}
        </>
      ) : (
        <EmptyState title="No events match">
          <p>Try a wider distance, another date, or fewer filters.</p>
          {filtered ? (
            <Button variant="outline" className="mt-5 rounded-full px-5" onClick={() => change(EMPTY_QUERY)}>
              Show all events
            </Button>
          ) : null}
        </EmptyState>
      )}
      <Sources feed={feed} />
    </div>
  );
}

export function DiscoverView() {
  const [state, setState] = useState<State>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const stop = new AbortController();
    loadFeed(stop.signal).then(
      (feed) => setState({ status: "ready", feed, now: Date.now() }),
      (error: Error) => {
        if (!stop.signal.aborted) setState({ status: "error", message: error.message });
      },
    );
    return () => stop.abort();
  }, [attempt]);

  return (
    <div className="reveal space-y-9">
      <PageHeading title="Discover Events" eyebrow="Beyond our own calendar">
        Upcoming hackathons, start-up events, meetups and conferences from around the world, gathered from FounderCal,
        Hackalendar and HackTrack EU.
      </PageHeading>
      {state.status === "loading" ? <Skeletons /> : null}
      {state.status === "error" ? (
        <EmptyState title="Events are not available right now">
          <p>{state.message}</p>
          <Button
            className="mt-5 rounded-full px-5"
            onClick={() => {
              setState({ status: "loading" });
              setAttempt(attempt + 1);
            }}
          >
            Try again
          </Button>
        </EmptyState>
      ) : null}
      {state.status === "ready" ? <Results feed={state.feed} now={state.now} /> : null}
    </div>
  );
}
