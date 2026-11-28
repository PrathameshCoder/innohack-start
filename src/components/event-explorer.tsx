"use client";

import { useId, useState } from "react";
import {
  BookmarkIcon,
  CheckIcon,
  CoffeeIcon,
  Grid2X2Icon,
  LayoutListIcon,
  LightbulbIcon,
  MicIcon,
  SearchIcon,
  SlidersHorizontalIcon,
  SparklesIcon,
  XIcon,
} from "lucide-react";
import { ScrollRow } from "@/components/scroll-row";
import { EventCard } from "@/components/cards";
import { EmptyState } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { berlinToday } from "@/lib/core/dates";
import type { AppData, EventItem } from "@/lib/core/types";
import { useSavedEvents } from "@/lib/data/use-saved-events";
import { EVENT_CATEGORIES, eventPresentation, type EventCategory } from "@/lib/event-presentation";
import { cn } from "@/lib/utils";

const CATEGORY_ICONS = {
  "All events": SparklesIcon,
  Connect: CoffeeIcon,
  Build: LightbulbIcon,
  Pitch: MicIcon,
  Members: CheckIcon,
};

export function EventExplorer({
  events,
  data,
  calendar = false,
}: {
  events: EventItem[];
  data: AppData;
  calendar?: boolean;
}) {
  const searchId = useId();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<EventCategory>("All events");
  const [period, setPeriod] = useState("upcoming");
  const [savedOnly, setSavedOnly] = useState(false);
  const [layout, setLayout] = useState<"grid" | "list">(calendar ? "list" : "grid");
  const { saved, toggle } = useSavedEvents(data.currentPersonId);
  const today = berlinToday();
  const normalizedQuery = query.trim().toLowerCase();
  const categories = EVENT_CATEGORIES.filter(
    (item) => item === "All events" || events.some((event) => eventPresentation(event).category === item),
  );
  const filtered = events.filter(
    (event) =>
      (period === "all" || (period === "upcoming" ? event.date >= today : event.date < today)) &&
      (category === "All events" || eventPresentation(event).category === category) &&
      (!savedOnly || saved.includes(event.id)) &&
      `${event.title} ${event.description} ${event.place}`.toLowerCase().includes(normalizedQuery),
  );
  const ordered = period === "past" ? [...filtered].reverse() : filtered;
  const activeFilters = normalizedQuery || category !== "All events" || savedOnly || period !== "upcoming";

  function reset() {
    setQuery("");
    setCategory("All events");
    setPeriod("upcoming");
    setSavedOnly(false);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row">
        <div className="relative flex-1">
          <label htmlFor={searchId} className="sr-only">
            Search events by name, description, or place
          </label>
          <SearchIcon
            aria-hidden="true"
            className="pointer-events-none absolute top-3.5 left-4 size-5 text-muted-foreground"
          />
          <Input
            id={searchId}
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Find your next thing…"
            className="h-12 rounded-xl bg-card pr-10 pl-12 text-base shadow-none"
          />
        </div>
        <div className="flex gap-2">
          <label className="relative flex flex-1 items-center sm:flex-none">
            <SlidersHorizontalIcon
              aria-hidden="true"
              className="pointer-events-none absolute left-4 size-4 text-muted-foreground"
            />
            <span className="sr-only">Event date range</span>
            <select
              value={period}
              onChange={(event) => setPeriod(event.target.value)}
              className="h-12 w-full rounded-xl border bg-card pr-10 pl-11 text-sm sm:w-44"
            >
              <option value="upcoming">Upcoming</option>
              <option value="past">Past events</option>
              <option value="all">All dates</option>
            </select>
          </label>
          <Button
            variant={savedOnly ? "default" : "outline"}
            className="h-12 gap-2 rounded-xl px-4"
            aria-pressed={savedOnly}
            onClick={() => setSavedOnly(!savedOnly)}
          >
            <BookmarkIcon fill={savedOnly ? "currentColor" : "none"} />
            <span>Saved</span>
          </Button>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <ScrollRow label="Event categories">
          {categories.map((item) => {
            const Icon = CATEGORY_ICONS[item];
            return (
              <button
                key={item}
                className="filter-pill"
                data-active={category === item}
                aria-pressed={category === item}
                onClick={() => setCategory(item)}
              >
                <Icon className="size-4" aria-hidden="true" />
                {item}
              </button>
            );
          })}
        </ScrollRow>
        <div className="flex items-center gap-1 rounded-lg border bg-card p-1" aria-label="Event layout">
          <Button
            variant={layout === "grid" ? "secondary" : "ghost"}
            size="icon"
            className="size-8"
            aria-label="Grid view"
            aria-pressed={layout === "grid"}
            onClick={() => setLayout("grid")}
          >
            <Grid2X2Icon className="size-4" />
          </Button>
          <Button
            variant={layout === "list" ? "secondary" : "ghost"}
            size="icon"
            className="size-8"
            aria-label="List view"
            aria-pressed={layout === "list"}
            onClick={() => setLayout("list")}
          >
            <LayoutListIcon className="size-4" />
          </Button>
        </div>
      </div>
      <div className="flex min-h-5 items-center justify-between gap-3 text-sm text-muted-foreground">
        <p role="status" aria-live="polite" aria-atomic="true">
          {ordered.length} {ordered.length === 1 ? "event" : "events"}
          {savedOnly ? " in your shortlist" : " to make room for"}
        </p>
        {activeFilters ? (
          <button className="inline-flex items-center gap-1.5 text-sm text-foreground hover:underline" onClick={reset}>
            <XIcon className="size-3.5" />
            Clear filters
          </button>
        ) : null}
      </div>
      {ordered.length ? (
        <div className={cn("grid gap-5", layout === "grid" ? "sm:grid-cols-2 xl:grid-cols-4" : "lg:grid-cols-2")}>
          {ordered.map((event) => (
            <EventCard
              key={event.id}
              event={event}
              data={data}
              saved={saved.includes(event.id)}
              onToggleSaved={() => toggle(event.id)}
              layout={layout}
            />
          ))}
        </div>
      ) : (
        <EmptyState title={savedOnly ? "Your next plan is waiting" : "No matches. Still plenty of possibilities."}>
          <p>
            {savedOnly
              ? "Tap the bookmark on an event to keep it here. Saved events stay on this device."
              : "Try another search, category, or date range."}
          </p>
          <Button variant="outline" className="mt-5 rounded-full px-5" onClick={reset}>
            Explore events
          </Button>
        </EmptyState>
      )}
    </div>
  );
}
