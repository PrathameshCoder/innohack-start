// Limits for text people type. supabase/schema.sql enforces the same numbers.
import type { PostKind } from "./types.ts";

export const LIMITS = { name: 60, about: 200, title: 120, body: 4000 } as const;

export class ActionError extends Error {}

export interface NewPost {
  kind: PostKind;
  title: string;
  body: string;
}

export interface ProfileChange {
  name: string;
  about: string;
}

function text(value: string, label: string, max: number, required = true): string {
  const clean = value.trim();
  if (required && clean === "") throw new ActionError(`Please fill in the ${label}.`);
  if (clean.length > max) throw new ActionError(`The ${label} can be ${max} characters at most.`);
  return clean;
}

export function cleanPost(input: NewPost): NewPost {
  return {
    kind: input.kind,
    title: text(input.title, "title", LIMITS.title),
    body: text(input.body, "message", LIMITS.body),
  };
}

export function cleanProfile(input: ProfileChange): ProfileChange {
  return {
    name: text(input.name, "name", LIMITS.name),
    about: text(input.about, "about line", LIMITS.about, false),
  };
}
