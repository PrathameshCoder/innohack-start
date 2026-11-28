"use client";

import type { Change } from "@/components/discover/types";
import { SELECT_CLASS } from "@/components/form";
import type { Query, Sort } from "@/lib/discovery/application/discover";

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
