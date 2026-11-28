// Three things for a student start-up chapter:
//   Run it again   what organisers learned travels to the next run of an event
//   Pitch room     teams prepare a pitch and get structured feedback
//   Ask and offer  "I need a designer" meets "I can help with pitch decks"
// Permissions are checked here, so hiding a button is never the only protection.
// These are our ideas, not yet confirmed with START.
import { currentPerson, saveEvent } from "./actions.ts";
import { can, canEditEvent } from "./permissions.ts";
import {
  ActionError,
  cleanEntry,
  cleanFeedback,
  cleanHandover,
  cleanPitch,
  type EntryInput,
  type EventInput,
  type FeedbackInput,
  type PitchInput,
} from "./validation.ts";
import type { AppData, BoardEntry, Handover, Pitch } from "./types.ts";

// Our suggested preparation list. Not official rules of any competition.
export const PREP_ITEMS = [
  "One sentence that says what you do",
  "The problem, explained with an example",
  "A demo, mock-up or prototype",
  "Slides for a three-minute pitch",
  "Two practice runs with a timer",
  "Answers to the five hardest questions",
] as const;

export const SCORES = [
  ["problem", "Problem is clear"],
  ["solution", "Solution convinces"],
  ["delivery", "Delivery"],
] as const;

// ---------------------------------------------------------------- Run it again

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

// ---------------------------------------------------------------- Pitch room

export function visiblePitches(data: AppData): Pitch[] {
  const me = currentPerson(data);
  return data.pitches
    .filter((pitch) => can(me.role, "pitch.view", { own: pitch.authorId === me.id }))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

// The pitch, if the current person may do this to it.
function pitchFor(data: AppData, pitchId: string, action: "pitch.edit" | "pitch.feedback"): Pitch {
  const me = currentPerson(data);
  const pitch = data.pitches.find((p) => p.id === pitchId);
  const own = pitch?.authorId === me.id;
  if (!pitch || !can(me.role, "pitch.view", { own }) || !can(me.role, action, { own })) {
    throw new ActionError(
      action === "pitch.edit"
        ? "Only the team that posted the pitch, or an admin, can change it."
        : "Members and admins give feedback, and not on their own pitch.",
    );
  }
  return pitch;
}

const replacePitch = (data: AppData, pitch: Pitch): AppData => ({
  ...data,
  pitches: data.pitches.map((p) => (p.id === pitch.id ? pitch : p)),
});

export function createPitch(data: AppData, input: PitchInput, id: string, now: Date = new Date()): AppData {
  const me = currentPerson(data);
  if (!can(me.role, "pitch.create")) throw new ActionError("Your role is not allowed to post a pitch.");
  const pitch: Pitch = {
    ...cleanPitch(input),
    id,
    authorId: me.id,
    createdAt: now.toISOString(),
    ready: [],
    feedback: [],
  };
  return { ...data, pitches: [...data.pitches, pitch] };
}

export function setPrep(data: AppData, pitchId: string, item: string, done: boolean): AppData {
  const pitch = pitchFor(data, pitchId, "pitch.edit");
  if (!(PREP_ITEMS as readonly string[]).includes(item)) throw new ActionError("That step is not on the list.");
  const others = pitch.ready.filter((r) => r !== item);
  return replacePitch(data, { ...pitch, ready: done ? [...others, item] : others });
}

// One piece of feedback per person; sending again replaces it.
export function giveFeedback(
  data: AppData,
  pitchId: string,
  input: FeedbackInput,
  id: string,
  now: Date = new Date(),
): AppData {
  const pitch = pitchFor(data, pitchId, "pitch.feedback");
  const authorId = data.currentPersonId;
  const entry = { ...cleanFeedback(input), id, authorId, createdAt: now.toISOString() };
  return replacePitch(data, {
    ...pitch,
    feedback: [...pitch.feedback.filter((f) => f.authorId !== authorId), entry],
  });
}

export function deletePitch(data: AppData, pitchId: string): AppData {
  const pitch = pitchFor(data, pitchId, "pitch.edit");
  return { ...data, pitches: data.pitches.filter((p) => p.id !== pitch.id) };
}

// Average of each score, one decimal; null while there is no feedback.
export function averageScores(pitch: Pitch): Record<(typeof SCORES)[number][0], number> | null {
  if (pitch.feedback.length === 0) return null;
  const mean = (key: (typeof SCORES)[number][0]) =>
    Math.round((pitch.feedback.reduce((sum, f) => sum + f[key], 0) / pitch.feedback.length) * 10) / 10;
  return { problem: mean("problem"), solution: mean("solution"), delivery: mean("delivery") };
}

// ---------------------------------------------------------------- Ask and offer

export function visibleEntries(data: AppData): BoardEntry[] {
  if (!can(currentPerson(data).role, "board.view")) return [];
  // Open ones first, newest first.
  return [...data.board].sort((a, b) => Number(b.open) - Number(a.open) || b.createdAt.localeCompare(a.createdAt));
}

// Open entries of the other kind, by someone else, sharing a skill. Best fit first.
export function findMatches(entry: BoardEntry, board: BoardEntry[]): { entry: BoardEntry; shared: string[] }[] {
  if (!entry.open) return [];
  return board
    .filter((other) => other.open && other.kind !== entry.kind && other.authorId !== entry.authorId)
    .map((other) => ({ entry: other, shared: other.tags.filter((tag) => entry.tags.includes(tag)) }))
    .filter((match) => match.shared.length > 0)
    .sort((a, b) => b.shared.length - a.shared.length);
}

export function createEntry(data: AppData, input: EntryInput, id: string, now: Date = new Date()): AppData {
  const me = currentPerson(data);
  if (!can(me.role, "board.post")) throw new ActionError("Your role is not allowed to post here.");
  const entry: BoardEntry = {
    ...cleanEntry(input),
    id,
    authorId: me.id,
    createdAt: now.toISOString(),
    open: true,
    responses: [],
  };
  return { ...data, board: [...data.board, entry] };
}

function entryFor(data: AppData, entryId: string, action: "board.respond" | "board.manage"): BoardEntry {
  const me = currentPerson(data);
  const entry = data.board.find((e) => e.id === entryId);
  if (!entry || !can(me.role, action, { own: entry.authorId === me.id })) {
    throw new ActionError(
      action === "board.manage"
        ? "Only the person who posted it, or an admin, can change it."
        : "You cannot respond to your own entry.",
    );
  }
  return entry;
}

const replaceEntry = (data: AppData, entry: BoardEntry): AppData => ({
  ...data,
  board: data.board.map((e) => (e.id === entry.id ? entry : e)),
});

export function setResponse(data: AppData, entryId: string, interested: boolean): AppData {
  const entry = entryFor(data, entryId, "board.respond");
  if (interested && !entry.open) throw new ActionError("This entry is closed.");
  const others = entry.responses.filter((id) => id !== data.currentPersonId);
  return replaceEntry(data, {
    ...entry,
    responses: interested ? [...others, data.currentPersonId] : others,
  });
}

export function setEntryOpen(data: AppData, entryId: string, open: boolean): AppData {
  return replaceEntry(data, { ...entryFor(data, entryId, "board.manage"), open });
}

export function deleteEntry(data: AppData, entryId: string): AppData {
  const entry = entryFor(data, entryId, "board.manage");
  return { ...data, board: data.board.filter((e) => e.id !== entry.id) };
}
