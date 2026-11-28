// Rules for what people type or upload. supabase/schema.sql enforces the same limits.
import type { EntryKind, Handover, PitchStage, PostKind, Visibility } from "./types.ts";

export const LIMITS = {
  name: 60,
  about: 200,
  title: 120,
  body: 4000,
  place: 200,
  link: 500,
  description: 4000,
  image: 400_000, // characters of the saved picture, roughly 290 KB
  note: 1000,
  step: 120,
  steps: 20,
  team: 60,
  oneLiner: 160,
} as const;

export class ActionError extends Error {}

export interface NewPost {
  kind: PostKind;
  title: string;
  body: string;
  image?: string | null;
}

export interface ProfileChange {
  name: string;
  about: string;
}

export interface EventInput {
  title: string;
  date: string;
  startTime: string;
  endTime: string | null;
  place: string;
  link: string | null;
  description: string;
  visibility: Visibility;
}

function text(value: string, label: string, max: number, required = true): string {
  const clean = value.trim();
  if (required && clean === "") throw new ActionError(`Please fill in the ${label}.`);
  if (clean.length > max) throw new ActionError(`The ${label} can be ${max} characters at most.`);
  return clean;
}

// Only pictures saved inside the entry itself: no web addresses, no SVG.
const IMAGE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/;

export function isSafeImage(value: unknown): value is string {
  return typeof value === "string" && value.length <= LIMITS.image && IMAGE.test(value);
}

export function cleanPost(input: NewPost): NewPost & { image: string | null } {
  const image = input.image ?? null;
  if (image !== null && !isSafeImage(image)) {
    throw new ActionError("That picture cannot be used. Choose a smaller JPEG, PNG or WebP picture.");
  }
  return {
    kind: input.kind,
    title: text(input.title, "title", LIMITS.title),
    body: text(input.body, "message", LIMITS.body),
    image,
  };
}

export function cleanProfile(input: ProfileChange): ProfileChange {
  return {
    name: text(input.name, "name", LIMITS.name),
    about: text(input.about, "about line", LIMITS.about, false),
  };
}

// A real calendar day written as YYYY-MM-DD.
function isDay(value: string): boolean {
  const day = new Date(`${value}T00:00:00Z`);
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(day.getTime()) && day.toISOString().startsWith(value);
}

const isClock = (value: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(value);

// Links must be ordinary web addresses, so a link can never run code.
export function isWebLink(value: string): boolean {
  try {
    return ["http:", "https:"].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}

export function cleanEvent(input: EventInput): EventInput {
  const title = text(input.title, "title", LIMITS.title);
  if (!isDay(input.date)) throw new ActionError("Please choose a date.");
  if (!isClock(input.startTime)) throw new ActionError("Please give a start time.");
  const endTime = input.endTime?.trim() || null;
  if (endTime !== null && (!isClock(endTime) || endTime <= input.startTime)) {
    throw new ActionError("The end time must be later than the start time, or left empty.");
  }
  const link = text(input.link ?? "", "link", LIMITS.link, false) || null;
  if (link !== null && !isWebLink(link)) {
    throw new ActionError("The link must start with https:// or http://.");
  }
  if (!["public", "members"].includes(input.visibility)) throw new ActionError("Please choose who can see it.");
  return {
    title,
    date: input.date,
    startTime: input.startTime,
    endTime,
    place: text(input.place, "place", LIMITS.place),
    link,
    description: text(input.description, "description", LIMITS.description, false),
    visibility: input.visibility,
  };
}

// ---------------------------------------------------------------- the three START features

export const STAGES: Record<PitchStage, string> = {
  idea: "Idea",
  prototype: "Prototype",
  users: "First users",
};

export const SKILLS = [
  "Design",
  "Development",
  "Product",
  "Marketing",
  "Sales",
  "Finance",
  "Legal",
  "Pitching",
  "Data",
  "Events",
] as const;

export interface PitchInput {
  team: string;
  oneLiner: string;
  problem: string;
  stage: PitchStage;
}

export interface FeedbackInput {
  problem: number;
  solution: number;
  delivery: number;
  strength: string;
  improve: string;
}

export interface EntryInput {
  kind: EntryKind;
  title: string;
  details: string;
  tags: string[];
}

export function cleanHandover(input: Handover): Handover {
  const checklist = input.checklist
    .map((item) => ({ text: item.text.trim(), done: Boolean(item.done) }))
    .filter((item) => item.text !== "");
  if (checklist.length > LIMITS.steps) throw new ActionError(`The checklist can have ${LIMITS.steps} steps at most.`);
  if (checklist.some((item) => item.text.length > LIMITS.step)) {
    throw new ActionError(`A checklist step can be ${LIMITS.step} characters at most.`);
  }
  return {
    worked: text(input.worked, "note on what worked", LIMITS.note, false),
    change: text(input.change, "note on what to change", LIMITS.note, false),
    checklist,
  };
}

export function cleanPitch(input: PitchInput): PitchInput {
  if (!Object.hasOwn(STAGES, input.stage)) throw new ActionError("Please choose a stage.");
  return {
    team: text(input.team, "team name", LIMITS.team),
    oneLiner: text(input.oneLiner, "one-sentence pitch", LIMITS.oneLiner),
    problem: text(input.problem, "problem", LIMITS.note),
    stage: input.stage,
  };
}

export function cleanFeedback(input: FeedbackInput): FeedbackInput {
  for (const score of [input.problem, input.solution, input.delivery]) {
    if (!Number.isInteger(score) || score < 1 || score > 5) throw new ActionError("Give each score from 1 to 5.");
  }
  return {
    problem: input.problem,
    solution: input.solution,
    delivery: input.delivery,
    strength: text(input.strength, "note on what is strong", LIMITS.note),
    improve: text(input.improve, "note on what to improve", LIMITS.note),
  };
}

export function cleanEntry(input: EntryInput): EntryInput {
  if (!["ask", "offer"].includes(input.kind)) throw new ActionError("Choose ask or offer.");
  const tags = [...new Set(input.tags)].filter((tag) => (SKILLS as readonly string[]).includes(tag));
  if (tags.length === 0 || tags.length > 4) throw new ActionError("Pick one to four skills.");
  return {
    kind: input.kind,
    title: text(input.title, "title", LIMITS.title),
    details: text(input.details, "details", LIMITS.note),
    tags,
  };
}
