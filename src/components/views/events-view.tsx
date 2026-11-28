"use client";

import { useState } from "react";
import { PlusIcon } from "lucide-react";
import { EventCard } from "@/components/events/event-card";
import { EventDialog } from "@/components/events/event-form";
import { EmptyState, Loading, PageHeading } from "@/components/states";
import { Button } from "@/components/ui/button";
import { currentPerson, visibleEvents } from "@/lib/core/actions";
import { berlinToday } from "@/lib/core/dates";
import { can } from "@/lib/core/permissions";
import { backend, useAppData } from "@/lib/data/use-app";

export function EventsView() {
  const snapshot = useAppData();
  const [adding, setAdding] = useState(false);
  if (!snapshot) return <Loading />;
  const { data } = snapshot;
  const { role } = currentPerson(data);
  const mayCreate = can(role, "event.create");
  const today = berlinToday();
  const events = visibleEvents(data);
  const upcoming = events.filter((event) => event.date >= today);
  const past = events.filter((event) => event.date < today).reverse();

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-3">
        <PageHeading title="Events" eyebrow="On the calendar">
          {role === "participant" ? "You see public events." : "You see all events."} Times are Nuremberg time.
        </PageHeading>
        {mayCreate ? (
          <Button className="h-10 shrink-0" onClick={() => setAdding(true)}>
            <PlusIcon />
            Add event
          </Button>
        ) : null}
      </div>

      <section className="stagger space-y-3">
        <h2 className="text-lg font-semibold">Upcoming</h2>
        {upcoming.length === 0 ? (
          <EmptyState title="No upcoming events">There is nothing on the calendar for you right now.</EmptyState>
        ) : (
          upcoming.map((event) => <EventCard key={event.id} event={event} data={data} />)
        )}
      </section>

      <section className="stagger space-y-3">
        <h2 className="text-lg font-semibold">Past</h2>
        {mayCreate && backend.mode === "demo" ? (
          <p className="text-sm text-muted-foreground">
            Press “Run it again” on a past event to start the next one with its lessons and checklist.
          </p>
        ) : null}
        {past.length === 0 ? (
          <EmptyState title="No past events" />
        ) : (
          past.map((event) => <EventCard key={event.id} event={event} data={data} />)
        )}
      </section>

      {mayCreate ? <EventDialog event={null} open={adding} onOpenChange={setAdding} /> : null}
    </div>
  );
}
