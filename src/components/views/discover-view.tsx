"use client";

import { Results } from "@/components/discover/results";
import { useFeed } from "@/components/discover/use-feed";
import { EmptyState, PageHeading } from "@/components/states";
import { Button } from "@/components/ui/button";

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

export function DiscoverView() {
  const { state, retry } = useFeed();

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
          <Button className="mt-5 rounded-full px-5" onClick={retry}>
            Try again
          </Button>
        </EmptyState>
      ) : null}
      {state.status === "ready" ? <Results feed={state.feed} now={state.now} /> : null}
    </div>
  );
}
