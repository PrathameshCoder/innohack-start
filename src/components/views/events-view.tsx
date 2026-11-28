"use client";

import { EventCard } from "@/components/cards";
import { EmptyState, Loading, PageHeading } from "@/components/states";
import { currentPerson, visibleEvents } from "@/lib/core/actions";
import { berlinToday } from "@/lib/core/dates";
import { useAppData } from "@/lib/data/use-app-data";

export function EventsView() {
  const snapshot = useAppData();
  if (!snapshot) return <Loading />;
  const { data } = snapshot;
  const { role } = currentPerson(data);
  const today = berlinToday();
  const events = visibleEvents(data);
  const upcoming = events.filter((event) => event.date >= today);
  const past = events.filter((event) => event.date < today).reverse();

  return (
    <div className="space-y-6">
      <PageHeading title="Events">
        {role === "participant" ? "You see public events." : "You see all events."} Times are Nuremberg time.
      </PageHeading>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Upcoming</h2>
        {upcoming.length === 0 ? (
          <EmptyState title="No upcoming events">There is nothing on the calendar for you right now.</EmptyState>
        ) : (
          upcoming.map((event) => <EventCard key={event.id} event={event} />)
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Past</h2>
        {past.length === 0 ? (
          <EmptyState title="No past events" />
        ) : (
          past.map((event) => <EventCard key={event.id} event={event} />)
        )}
      </section>
    </div>
  );
}
