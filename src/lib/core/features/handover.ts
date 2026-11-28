// Run it again: what organisers learned travels to the next run of an event.

import { currentPerson, saveEvent } from "../actions.ts";
import { can, canEditEvent } from "../permissions.ts";
import { ActionError, cleanHandover, type EventInput } from "../validation.ts";
import type { AppData, Handover } from "../types.ts";

export function saveHandover(data: AppData, eventId: string, handover: Handover): AppData {
  const me = currentPerson(data);
  const event = data.events.find((e) => e.id === eventId);
  if (!event || !can(me.role, "handover.view") || !canEditEvent(me, event)) {
    throw new ActionError("Only an admin or the person who made this event can write its handover.");
  }
  const clean = cleanHandover(handover);
  return { ...data, events: data.events.map((e) => (e.id === eventId ? { ...e, handover: clean } : e)) };
}

// A new event started from an old one. The person must choose a new date. The old
// checklist comes along unticked; the lessons stay linked to the old event.
export function rerunEvent(data: AppData, sourceId: string, input: EventInput, newId: string): AppData {
  const me = currentPerson(data);
  const source = data.events.find((e) => e.id === sourceId);
  if (!source || !can(me.role, "handover.view") || !can(me.role, "event.create")) {
    throw new ActionError("Your role is not allowed to run an event again.");
  }
  if (input.date === source.date) throw new ActionError("Choose a new date for the next run.");
  const saved = saveEvent(data, null, input, newId);
  const handover: Handover = {
    worked: "",
    change: "",
    checklist: (source.handover?.checklist ?? []).map((item) => ({ text: item.text, done: false })),
  };
  return {
    ...saved,
    events: saved.events.map((e) => (e.id === newId ? { ...e, copiedFrom: sourceId, handover } : e)),
  };
}
