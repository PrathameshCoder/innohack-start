"use client";

import { CalendarDaysIcon } from "lucide-react";
import { EventExplorer } from "@/components/event-explorer";
import { Loading, PageHeading } from "@/components/states";
import { currentPerson, visibleEvents } from "@/lib/core/actions";
import { useAppData } from "@/lib/data/use-app";

export function EventsView() {
  const snapshot = useAppData();
  if (!snapshot) return <Loading />;
  const { data } = snapshot;
  const viewer = currentPerson(data);
  return (
    <div className="reveal space-y-9">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="eyebrow mb-3 text-primary">Clear a little space in your calendar</p>
          <PageHeading title="The lineup.">
            From first hellos to your next big idea.{" "}
            {viewer.role === "participant" ? "Explore events open to everyone." : "Explore public and member events."}
          </PageHeading>
        </div>
        <div className="hidden size-20 rotate-6 items-center justify-center rounded-2xl bg-[#d5f566] text-[#343c22] sm:flex">
          <CalendarDaysIcon className="size-9" strokeWidth={1.5} />
        </div>
      </div>
      <EventExplorer events={visibleEvents(data)} personId={viewer.id} calendar />
    </div>
  );
}
