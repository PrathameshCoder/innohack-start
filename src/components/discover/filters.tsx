"use client";

// Search, place and the other filters of "Discover Events".
import { useId, useMemo, useState } from "react";
import { LoaderCircleIcon, LocateFixedIcon, SearchIcon } from "lucide-react";
import { ScrollRow } from "@/components/scroll-row";
import { Field, SELECT_CLASS } from "@/components/form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { RADII, type Place, type Query, type Sort } from "@/lib/discovery/application/discover";
import { CATEGORIES, SOURCES, SOURCE_IDS, type Format, type SourceId } from "@/lib/discovery/domain/event";
import { plain } from "@/lib/discovery/domain/rules";
import { countryName } from "@/lib/discovery/presentation/format";

export type Change = (change: Partial<Query>) => void;

function LocationFilters({ query, change, places }: { query: Query; change: Change; places: Place[] }) {
  const id = useId();
  const [locating, setLocating] = useState(false);
  const [problem, setProblem] = useState("");
  const countries = useMemo(
    () =>
      [...new Set(places.flatMap((p) => (p.country ? [p.country] : [])))].sort((a, b) =>
        (countryName(a) ?? a).localeCompare(countryName(b) ?? b),
      ),
    [places],
  );
  const cities = places.filter((p) => !query.country || p.country === query.country);

  function locate() {
    setProblem("");
    if (!navigator.geolocation) {
      setProblem("This browser cannot share a location. Choose a city instead.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocating(false);
        change({
          near: { latitude: coords.latitude, longitude: coords.longitude },
          radiusKm: query.radiusKm ?? 100,
          country: null,
          city: null,
          sort: "distance",
        });
      },
      () => {
        setLocating(false);
        setProblem("Your location was not shared. Choose a city instead.");
      },
      { timeout: 10_000, maximumAge: 600_000 },
    );
  }

  return (
    <fieldset className="space-y-3">
      <legend className="sr-only">Location</legend>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Field id={`${id}-country`} label="Country">
          <select
            id={`${id}-country`}
            className={SELECT_CLASS}
            value={query.country ?? ""}
            onChange={(e) => change({ country: e.target.value || null, city: null, near: null, sort: "date" })}
          >
            <option value="">Worldwide</option>
            {countries.map((code) => (
              <option key={code} value={code}>
                {countryName(code)}
              </option>
            ))}
          </select>
        </Field>
        <Field id={`${id}-city`} label="City">
          <select
            id={`${id}-city`}
            className={SELECT_CLASS}
            value={query.city ? `${query.city}|${query.country ?? ""}` : ""}
            onChange={(e) => {
              const [city, country] = e.target.value.split("|");
              change({
                city: city || null,
                country: city ? country || null : query.country,
                near: null,
                sort: "date",
              });
            }}
          >
            <option value="">Any city</option>
            {cities.map((p) => (
              <option key={`${plain(p.city)}|${p.country}`} value={`${p.city}|${p.country ?? ""}`}>
                {p.city} ({p.count})
              </option>
            ))}
          </select>
        </Field>
        <Field id={`${id}-radius`} label="Distance">
          <select
            id={`${id}-radius`}
            className={SELECT_CLASS}
            value={query.radiusKm ?? ""}
            disabled={!query.near && !query.city}
            onChange={(e) => change({ radiusKm: e.target.value ? Number(e.target.value) : null })}
          >
            <option value="">{query.near ? "Any distance" : query.city ? "This city only" : "Choose a place"}</option>
            {RADII.map((km) => (
              <option key={km} value={km}>
                Within {km} km
              </option>
            ))}
          </select>
        </Field>
        <div className="flex items-end">
          <Button
            type="button"
            variant={query.near ? "default" : "outline"}
            className="h-10 w-full"
            aria-pressed={Boolean(query.near)}
            disabled={locating}
            onClick={() => (query.near ? change({ near: null, radiusKm: null, sort: "date" }) : locate())}
          >
            {locating ? <LoaderCircleIcon className="animate-spin" /> : <LocateFixedIcon />}
            {query.near ? "Using your location" : "Use my location"}
          </Button>
        </div>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          className="size-4"
          checked={query.includeOnline}
          onChange={(e) => change({ includeOnline: e.target.checked })}
        />
        Show online events wherever I look
      </label>
      {problem ? (
        <p role="alert" className="text-sm text-destructive">
          {problem}
        </p>
      ) : (
        <p className="text-xs text-muted-foreground">
          Your location stays in this browser. It is only used to measure distances.
        </p>
      )}
    </fieldset>
  );
}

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

export function SortSelect({ query, change }: { query: Query; change: Change }) {
  return (
    <label className="flex items-center gap-2 text-sm">
      <span className="text-muted-foreground">Sort by</span>
      <select
        className={`${SELECT_CLASS} !w-48`}
        value={query.sort}
        onChange={(e) => change({ sort: e.target.value as Sort })}
      >
        <option value="date">Date, soonest first</option>
        <option value="distance" disabled={!query.near && !query.city}>
          Nearest first
        </option>
        <option value="added">Recently added</option>
        <option value="deadline">Registration deadline</option>
      </select>
    </label>
  );
}
