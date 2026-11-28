"use client";

import { BookmarkIcon, CalendarDaysIcon, Clock3Icon, ExternalLinkIcon, MapPinIcon, UsersIcon } from "lucide-react";
import { EventPoster } from "@/components/event-poster";
import { EventControls } from "@/components/events/event-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatDate, formatTimeRange } from "@/lib/core/dates";
import type { AppData, EventItem } from "@/lib/core/types";
import { eventWebsite } from "@/lib/event-presentation";

export function EventDetails({
  event,
  data,
  saved,
  onToggleSaved,
}: {
  event: EventItem;
  data: AppData;
  saved: boolean;
  onToggleSaved: () => void;
}) {
  const website = eventWebsite(event.link);
  return (
    <DialogContent className="max-h-[90dvh] auto-rows-max gap-0 overflow-y-auto p-0 sm:max-w-xl [&_[data-slot=dialog-close]]:rounded-full [&_[data-slot=dialog-close]]:bg-card [&_[data-slot=dialog-close]]:text-foreground">
      <EventPoster event={event} className="aspect-[2.4] rounded-t-2xl p-7" />
      <div className="space-y-6 p-6 sm:p-8">
        <DialogHeader>
          <Badge variant="secondary" className="mb-2 w-fit">
            {event.visibility === "public" ? "Everyone's invited" : "Members only"}
          </Badge>
          <DialogTitle className="text-3xl leading-tight font-bold tracking-[-0.045em]">{event.title}</DialogTitle>
          <DialogDescription className="pt-2 text-base leading-relaxed">{event.description}</DialogDescription>
        </DialogHeader>
        <dl className="grid gap-4 rounded-2xl bg-muted/70 p-5 text-sm">
          <div>
            <dt className="flex items-center gap-3 font-semibold">
              <CalendarDaysIcon aria-hidden="true" className="size-5 shrink-0 text-primary" />
              {formatDate(event.date)}
            </dt>
            <dd className="mt-1 flex items-center gap-1.5 pl-8 text-muted-foreground">
              <Clock3Icon aria-hidden="true" className="size-3.5" />
              {formatTimeRange(event.startTime, event.endTime)} · Europe/Berlin
            </dd>
          </div>
          <div>
            <dt className="flex items-center gap-3 font-semibold">
              <MapPinIcon aria-hidden="true" className="size-5 shrink-0 text-primary" />
              The place
            </dt>
            <dd className="mt-1 pl-8 break-words text-muted-foreground">{event.place}</dd>
          </div>
          <div>
            <dt className="sr-only">RSVPs</dt>
            <dd className="flex items-center gap-3">
              <UsersIcon aria-hidden="true" className="size-5 shrink-0 text-primary" />
              {event.rsvps.length
                ? `${event.rsvps.length} ${event.rsvps.length === 1 ? "person" : "people"} going`
                : "No RSVPs yet"}
            </dd>
          </div>
        </dl>
        <div className="flex flex-wrap gap-3">
          <Button variant="outline" className="h-11 rounded-full px-5" aria-pressed={saved} onClick={onToggleSaved}>
            <BookmarkIcon fill={saved ? "currentColor" : "none"} />
            {saved ? "Saved" : "Save event"}
          </Button>
          {website ? (
            <Button asChild variant="link" className="h-11">
              <a href={website} target="_blank" rel="noopener noreferrer">
                Event website
                <ExternalLinkIcon />
              </a>
            </Button>
          ) : null}
        </div>
        <p className="text-xs leading-relaxed text-muted-foreground">
          Saving adds this event to your shortlist on this device. Use Enrol me to register your place.
        </p>
        <EventControls event={event} data={data} />
      </div>
    </DialogContent>
  );
}
