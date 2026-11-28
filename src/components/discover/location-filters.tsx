"use client";

// Where to look: country, city, distance, own location and online events.

import { useId, useMemo, useState } from "react";
import { LoaderCircleIcon, LocateFixedIcon } from "lucide-react";
import type { Change } from "@/components/discover/types";
import { Field, SELECT_CLASS } from "@/components/form";
import { Button } from "@/components/ui/button";
import { RADII, type Place, type Query } from "@/lib/discovery/application/discover";
import { plain } from "@/lib/discovery/domain/rules";
import { countryName } from "@/lib/discovery/presentation/format";

export function LocationFilters({ query, change, places }: { query: Query; change: Change; places: Place[] }) {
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
