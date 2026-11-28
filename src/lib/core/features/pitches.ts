// Pitch room: teams prepare a pitch and get structured feedback.

import { currentPerson } from "../actions.ts";
import { can } from "../permissions.ts";
import { ActionError, cleanFeedback, cleanPitch, type FeedbackInput, type PitchInput } from "../validation.ts";
import type { AppData, Pitch } from "../types.ts";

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
