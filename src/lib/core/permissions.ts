// Who may do what. This is our assumption until START confirms it.
// Three places must agree: this file, the expected table in checks/permissions.mjs,
// and the database rules in supabase/schema.sql (checks/database-rules.mjs compares).
import type { PostKind, Role, Visibility } from "./types.ts";

export const ROLES = ["admin", "member", "participant"] as const satisfies readonly Role[];

export const POST_KINDS = ["question", "post", "announcement"] as const satisfies readonly PostKind[];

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
  "announcement.create",
  "reply.create",
  "post.edit",
  "post.delete",
  "roles.manage",
  "handover.view",
  "pitch.view",
  "pitch.create",
  "pitch.feedback",
  "pitch.edit",
  "board.view",
  "board.post",
  "board.respond",
  "board.manage",
  "voice.join",
] as const;
export type Action = (typeof ACTIONS)[number];

// What the action is aimed at, when that matters.
export interface Subject {
  visibility?: Visibility;
  kind?: PostKind;
  own?: boolean; // true when the person made it themselves
}

type Rule = "always" | "publicEvents" | "openPosts" | "ownThings" | "othersThings";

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
    "announcement.create": "always",
    "reply.create": "always",
    "post.edit": "always",
    "post.delete": "always",
    "roles.manage": "always",
    "handover.view": "always",
    "pitch.view": "always",
    "pitch.create": "always",
    "pitch.feedback": "othersThings",
    "pitch.edit": "always",
    "board.view": "always",
    "board.post": "always",
    "board.respond": "othersThings",
    "board.manage": "always",
    "voice.join": "always",
  },
  member: {
    "event.view": "always",
    "event.rsvp": "always",
    "event.create": "always",
    "event.edit": "ownThings",
    "post.view": "always",
    "post.create": "always",
    "question.create": "always",
    "announcement.create": "always",
    "reply.create": "always",
    "handover.view": "always",
    "pitch.view": "always",
    "pitch.create": "always",
    "pitch.feedback": "othersThings",
    "pitch.edit": "ownThings",
    "board.view": "always",
    "board.post": "always",
    "board.respond": "othersThings",
    "board.manage": "ownThings",
    "voice.join": "always",
  },
  participant: {
    "event.view": "publicEvents",
    "event.rsvp": "publicEvents",
    "post.view": "openPosts",
    "question.create": "always",
    // Participants see and change only their own pitch.
    "pitch.view": "ownThings",
    "pitch.create": "always",
    "pitch.edit": "ownThings",
    "board.view": "always",
    "board.post": "always",
    "board.respond": "othersThings",
    "board.manage": "ownThings",
    "voice.join": "always",
  },
};

// Anything not listed above is refused.
export function can(role: Role, action: Action, subject: Subject = {}): boolean {
  const rule = Object.hasOwn(RULES, role) ? RULES[role][action] : undefined;
  if (rule === "always") return true;
  if (rule === "publicEvents") return subject.visibility === "public";
  // Questions and announcements are meant for everyone.
  if (rule === "openPosts") return subject.kind === "question" || subject.kind === "announcement";
  if (rule === "ownThings") return subject.own === true;
  // Must be known to be someone else's.
  if (rule === "othersThings") return subject.own === false;
  return false;
}

// Admins edit every event; a member edits only the ones they made.
export function canEditEvent(person: { id: string; role: Role }, event: { createdBy?: string | null }): boolean {
  return can(person.role, "event.edit", { own: event.createdBy === person.id });
}

const CREATE_ACTION: Record<PostKind, Action> = {
  question: "question.create",
  post: "post.create",
  announcement: "announcement.create",
};

export function canCreate(role: Role, kind: PostKind): boolean {
  return Object.hasOwn(CREATE_ACTION, kind) && can(role, CREATE_ACTION[kind]);
}

export const KIND_LABELS: Record<PostKind, string> = {
  question: "Question",
  post: "Post",
  announcement: "Announcement",
};

export const ROLE_LABELS: Record<Role, string> = {
  admin: "Admin",
  member: "Member",
  participant: "Participant",
};

export const ROLE_SUMMARIES: Record<Role, string> = {
  admin: "Manages roles. Creates, edits and deletes events and posts.",
  member: "Sees all events, creates events and edits their own, enrols, and writes in the community.",
  participant: "Sees public events, enrols and asks questions.",
};
