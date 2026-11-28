"use client";

import Link from "next/link";
import { PostCard } from "@/components/cards";
import { EventCard } from "@/components/events/event-card";
import { EmptyState, Loading, PageHeading } from "@/components/states";
import { currentPerson, visibleEvents, visiblePosts } from "@/lib/core/actions";
import { berlinToday } from "@/lib/core/dates";
import { ROLE_LABELS, ROLE_SUMMARIES } from "@/lib/core/permissions";
import { useAppData } from "@/lib/data/use-app";

export function HomeView() {
  const snapshot = useAppData();
  if (!snapshot) return <Loading />;
  const { data } = snapshot;
  const viewer = currentPerson(data);
  const today = berlinToday();
  const upcoming = visibleEvents(data)
    .filter((event) => event.date >= today)
    .slice(0, 3);
  const latest = visiblePosts(data).slice(0, 2);

  return (
    <div className="space-y-6">
      <PageHeading title={`Hello, ${viewer.name}`}>
        {ROLE_LABELS[viewer.role]}: {ROLE_SUMMARIES[viewer.role]}
      </PageHeading>

      <section className="space-y-3">
        <div className="flex items-baseline justify-between">
          <h2 className="text-lg font-semibold">Next events</h2>
          <Link href="/events" className="py-2 text-sm font-medium text-primary underline-offset-4 hover:underline">
            All events
          </Link>
        </div>
        {upcoming.length === 0 ? (
          <EmptyState title="No upcoming events">There is nothing on the calendar for you right now.</EmptyState>
        ) : (
          upcoming.map((event) => <EventCard key={event.id} event={event} data={data} />)
        )}
      </section>

      <section className="space-y-3">
        <div className="flex items-baseline justify-between">
          <h2 className="text-lg font-semibold">From the community</h2>
          <Link href="/community" className="py-2 text-sm font-medium text-primary underline-offset-4 hover:underline">
            All of it
          </Link>
        </div>
        {latest.length === 0 ? (
          <EmptyState title="Nothing here yet">No posts or questions to show.</EmptyState>
        ) : (
          latest.map((post) => <PostCard key={post.id} post={post} data={data} />)
        )}
      </section>
    </div>
  );
}
