// Who may do what. This is our assumption until START confirms it.
// checks/permissions.mjs holds the full expected table: change both together.
import type { PostKind, Role, Visibility } from "./types.ts";

export const ROLES = ["admin", "member", "participant"] as const satisfies readonly Role[];

export const ACTIONS = [
  "event.view",
  "event.rsvp",
  "event.create",
  "event.edit",
  "event.delete",
  "helper.use",
  "post.view",
  "post.create",
  "question.create",
  "reply.create",
  "post.edit",
  "post.delete",
  "roles.manage",
] as const;
export type Action = (typeof ACTIONS)[number];

// What the action is aimed at, when that matters.
export interface Subject {
  visibility?: Visibility;
  kind?: PostKind;
}

type Rule = "always" | "publicEvents" | "questions";

const RULES: Record<Role, Partial<Record<Action, Rule>>> = {
  admin: {
    "event.view": "always",
    "event.rsvp": "always",
    "event.create": "always",
    "event.edit": "always",
    "event.delete": "always",
    "helper.use": "always",
    "post.view": "always",
    "post.create": "always",
    "question.create": "always",
    "reply.create": "always",
    "post.edit": "always",
    "post.delete": "always",
    "roles.manage": "always",
  },
  member: {
    "event.view": "always",
    "event.rsvp": "always",
    "post.view": "always",
    "post.create": "always",
    "question.create": "always",
    "reply.create": "always",
  },
  participant: {
    "event.view": "publicEvents",
    "event.rsvp": "publicEvents",
    "post.view": "questions",
    "question.create": "always",
  },
};

// Anything not listed above is refused.
export function can(role: Role, action: Action, subject: Subject = {}): boolean {
  const rule = Object.hasOwn(RULES, role) ? RULES[role][action] : undefined;
  if (rule === "always") return true;
  if (rule === "publicEvents") return subject.visibility === "public";
  if (rule === "questions") return subject.kind === "question";
  return false;
}

export const ROLE_LABELS: Record<Role, string> = {
  admin: "Admin",
  member: "Member",
  participant: "Participant",
};

export const ROLE_SUMMARIES: Record<Role, string> = {
  admin: "Manages roles. Creates, edits and deletes events and posts.",
  member: "Sees all events, RSVPs, posts and replies in the community.",
  participant: "Sees public events, RSVPs and asks questions.",
};
