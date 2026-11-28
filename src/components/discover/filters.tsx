"use client";

// Search, categories and the other filters of "Discover Events".

import { useId } from "react";
import { SearchIcon } from "lucide-react";
import { LocationFilters } from "@/components/discover/location-filters";
import type { Change } from "@/components/discover/types";
import { Field, SELECT_CLASS } from "@/components/form";
import { ScrollRow } from "@/components/scroll-row";
import { Input } from "@/components/ui/input";
import type { Place, Query } from "@/lib/discovery/application/discover";
import { CATEGORIES, SOURCES, SOURCE_IDS, type Format, type SourceId } from "@/lib/discovery/domain/event";

export function Filters({
  query,
  change,
  places,
  counts,
}: {
  query: Query;
  change: Change;
  places: Place[];
  counts: Map<string, number>;
}) {
  const id = useId();
  return (
    <div className="space-y-5">
      <div className="relative">
        <label htmlFor={`${id}-search`} className="sr-only">
          Search events by name, organiser, place or topic
        </label>
        <SearchIcon
          aria-hidden="true"
          className="pointer-events-none absolute top-3.5 left-4 size-5 text-muted-foreground"
        />
        <Input
          id={`${id}-search`}
          type="search"
          value={query.text}
          onChange={(e) => change({ text: e.target.value })}
          placeholder="Search events, organisers, topics…"
          className="h-12 rounded-xl bg-card pr-4 pl-12 text-base shadow-none"
        />
      </div>
      <div className="space-y-5 rounded-2xl border bg-card p-4 sm:p-5">
        <LocationFilters query={query} change={change} places={places} />
        <div className="grid grid-cols-2 gap-3 border-t pt-4 lg:grid-cols-5">
          <Field id={`${id}-from`} label="From">
            <Input
              id={`${id}-from`}
              type="date"
              className="h-10"
              value={query.from ?? ""}
              onChange={(e) => change({ from: e.target.value || null })}
            />
          </Field>
          <Field id={`${id}-to`} label="To">
            <Input
              id={`${id}-to`}
              type="date"
              className="h-10"
              value={query.to ?? ""}
              onChange={(e) => change({ to: e.target.value || null })}
            />
          </Field>
          <Field id={`${id}-price`} label="Price">
            <select
              id={`${id}-price`}
              className={SELECT_CLASS}
              value={query.price ?? ""}
              onChange={(e) => change({ price: (e.target.value || null) as Query["price"] })}
            >
              <option value="">Free and paid</option>
              <option value="free">Free</option>
              <option value="paid">Paid</option>
            </select>
          </Field>
          <Field id={`${id}-format`} label="Format">
            <select
              id={`${id}-format`}
              className={SELECT_CLASS}
              value={query.format ?? ""}
              onChange={(e) => change({ format: (e.target.value || null) as Format | null })}
            >
              <option value="">Any format</option>
              <option value="in_person">In person</option>
              <option value="online">Online</option>
              <option value="hybrid">Hybrid</option>
            </select>
          </Field>
          <Field id={`${id}-source`} label="Source">
            <select
              id={`${id}-source`}
              className={SELECT_CLASS}
              value={query.source ?? ""}
              onChange={(e) => change({ source: (e.target.value || null) as SourceId | null })}
            >
              <option value="">All sources</option>
              {SOURCE_IDS.map((source) => (
                <option key={source} value={source}>
                  {SOURCES[source].name}
                </option>
              ))}
            </select>
          </Field>
        </div>
      </div>
      <ScrollRow label="Event categories">
        {[null, ...CATEGORIES.filter((c) => counts.has(c))].map((category) => (
          <button
            key={category ?? "all"}
            type="button"
            className="filter-pill"
            data-active={query.category === category}
            aria-pressed={query.category === category}
            onClick={() => change({ category })}
          >
            {category ?? "All categories"}
          </button>
        ))}
      </ScrollRow>
    </div>
  );
}
