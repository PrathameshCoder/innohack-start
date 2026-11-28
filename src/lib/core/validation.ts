// Rules for what people type or upload. supabase/schema.sql enforces the same limits.
import type { PostKind, Visibility } from "./types.ts";

export const LIMITS = {
  name: 60,
  about: 200,
  title: 120,
  body: 4000,
  place: 200,
  link: 500,
  description: 4000,
  image: 400_000, // characters of the saved picture, roughly 290 KB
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
