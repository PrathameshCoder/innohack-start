"use client";

// The filters, the matching events and the choice of layout.

import { useDeferredValue, useMemo, useState } from "react";
import { Grid2X2Icon, LayoutListIcon, XIcon } from "lucide-react";
import { DataSources, when } from "@/components/discover/data-sources";
import { Filters } from "@/components/discover/filters";
import { FoundCard } from "@/components/discover/found-card";
import { SortSelect } from "@/components/discover/sort-select";
import type { Change } from "@/components/discover/types";
import { EmptyState } from "@/components/states";
import { Button } from "@/components/ui/button";
import {
  EMPTY_QUERY,
  discover,
  page,
  places as placesOf,
  resolveQuery,
  type Query,
} from "@/lib/discovery/application/discover";
import { SOURCES, type Feed } from "@/lib/discovery/domain/event";
import { isUpcoming } from "@/lib/discovery/domain/rules";
import { cn } from "@/lib/utils";

export function Results({ feed, now }: { feed: Feed; now: number }) {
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

  const asked = useDeferredValue(query);
  const found = useMemo(() => discover(upcoming, resolveQuery(asked, places), now), [asked, upcoming, places, now]);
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
      <DataSources feed={feed} />
    </div>
  );
}
