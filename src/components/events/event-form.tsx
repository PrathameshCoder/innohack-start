"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Lessons } from "@/components/events/handover";
import { Field, FormError, SELECT_CLASS, useSubmit } from "@/components/form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { formatDate } from "@/lib/core/dates";
import { rerunEvent } from "@/lib/core/features";
import type { EventItem, Visibility } from "@/lib/core/types";
import { LIMITS, type EventInput } from "@/lib/core/validation";
import { backend } from "@/lib/data/use-app";

const blank: EventInput = {
  title: "",
  date: "",
  startTime: "",
  endTime: null,
  place: "",
  link: null,
  description: "",
  visibility: "members",
};

// A new run starts with the old facts, and no date: the person has to choose it.
function startingPoint(event: EventItem | null, template: EventItem | undefined): EventInput {
  if (event) return event;
  return template ? { ...template, date: "" } : blank;
}

function EventForm({ event, template, onDone }: { event: EventItem | null; template?: EventItem; onDone: () => void }) {
  const [input, setInput] = useState<EventInput>(() => startingPoint(event, template));
  const set = (change: Partial<EventInput>) => setInput((old) => ({ ...old, ...change }));
  const { busy, error, onSubmit } = useSubmit(async () => {
    if (template && backend.mode === "demo") {
      await backend.change((data, newId) => rerunEvent(data, template.id, input, newId));
      toast.success("Next run created. Its checklist is ready to tick off.");
    } else {
      await backend.saveEvent(event?.id ?? null, input);
      toast.success(event ? "Event saved." : "Event created.");
    }
    onDone();
  });

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {template?.handover ? (
        <Lessons handover={template.handover} title={`Lessons from ${formatDate(template.date)}`} />
      ) : null}
      <Field id="event-title" label="Title">
        <Input
          id="event-title"
          className="h-10"
          value={input.title}
          maxLength={LIMITS.title}
          required
          onChange={(e) => set({ title: e.target.value })}
        />
      </Field>
      <Field id="event-date" label="Date">
        <Input
          id="event-date"
          type="date"
          className="h-10"
          value={input.date}
          required
          onChange={(e) => set({ date: e.target.value })}
        />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field id="event-start" label="Start time">
          <Input
            id="event-start"
            type="time"
            className="h-10"
            value={input.startTime}
            required
            onChange={(e) => set({ startTime: e.target.value })}
          />
        </Field>
        <Field id="event-end" label="End (optional)">
          <Input
            id="event-end"
            type="time"
            className="h-10"
            value={input.endTime ?? ""}
            onChange={(e) => set({ endTime: e.target.value || null })}
          />
        </Field>
      </div>
      <Field id="event-place" label="Place">
        <Input
          id="event-place"
          className="h-10"
          value={input.place}
          maxLength={LIMITS.place}
          required
          onChange={(e) => set({ place: e.target.value })}
        />
      </Field>
      <Field id="event-link" label="Link (optional)">
        <Input
          id="event-link"
          type="url"
          className="h-10"
          placeholder="https://"
          value={input.link ?? ""}
          maxLength={LIMITS.link}
          onChange={(e) => set({ link: e.target.value || null })}
        />
      </Field>
      <Field id="event-description" label="Description">
        <Textarea
          id="event-description"
          className="min-h-24"
          value={input.description}
          maxLength={LIMITS.description}
          onChange={(e) => set({ description: e.target.value })}
        />
      </Field>
      <Field id="event-visibility" label="Who can see it">
        <select
          id="event-visibility"
          className={SELECT_CLASS}
          value={input.visibility}
          onChange={(e) => set({ visibility: e.target.value as Visibility })}
        >
          <option value="members">Members only</option>
          <option value="public">Public</option>
        </select>
      </Field>
      <FormError message={error} />
      <Button type="submit" className="h-10 w-full" disabled={busy}>
        {busy ? "Saving…" : event ? "Save changes" : "Create event"}
      </Button>
    </form>
  );
}

// event null: a new one. With a template, the next run of that event.
export function EventDialog({
  event,
  template,
  open,
  onOpenChange,
}: {
  event: EventItem | null;
  template?: EventItem;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{event ? "Edit event" : template ? "Run it again" : "Add event"}</DialogTitle>
          <DialogDescription>
            {template ? "Check the facts and choose the new date. " : ""}Times are Nuremberg time.
          </DialogDescription>
        </DialogHeader>
        <EventForm event={event} template={template} onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}
