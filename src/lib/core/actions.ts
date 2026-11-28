// Reading and changing app data. Permissions are enforced here, not only in the
// buttons. With a database, supabase/schema.sql enforces the same rules on the server.
import { berlinToday } from "./dates.ts";
import { ROLES, can, canCreate, canEditEvent } from "./permissions.ts";
import {
  ActionError,
  cleanEvent,
  cleanPost,
  cleanProfile,
  type EventInput,
  type NewPost,
  type ProfileChange,
} from "./validation.ts";
import type { AppData, EventItem, Person, Post, Role } from "./types.ts";

export { ActionError };

export function currentPerson(data: AppData): Person {
  const person = data.people.find((p) => p.id === data.currentPersonId);
  if (!person) throw new ActionError("The current person does not exist.");
  return person;
}

export function personName(data: AppData, id: string): string {
  return data.people.find((p) => p.id === id)?.name ?? "Someone";
}

export function visibleEvents(data: AppData): EventItem[] {
  const { role } = currentPerson(data);
  return data.events
    .filter((event) => can(role, "event.view", event))
    .sort((a, b) => `${a.date}T${a.startTime}`.localeCompare(`${b.date}T${b.startTime}`));
}

export function visiblePosts(data: AppData): Post[] {
  const { role } = currentPerson(data);
  return data.posts
    .filter((post) => can(role, "post.view", post))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

// Look at the app as another person. Used after logging in.
export function viewAs(data: AppData, personId: string): AppData {
  if (!data.people.some((p) => p.id === personId)) {
    throw new ActionError("That demo person does not exist.");
  }
  return { ...data, currentPersonId: personId };
}

// id is null for a new event. newId is only used then.
export function saveEvent(data: AppData, id: string | null, input: EventInput, newId: string): AppData {
  const me = currentPerson(data);
  if (id === null) {
    if (!can(me.role, "event.create")) throw new ActionError("Your role is not allowed to create events.");
    const event: EventItem = { ...cleanEvent(input), id: newId, rsvps: [], createdBy: me.id };
    return { ...data, events: [...data.events, event] };
  }
  const old = data.events.find((e) => e.id === id);
  if (!old) throw new ActionError("That event no longer exists.");
  if (!canEditEvent(me, old)) throw new ActionError("Only an admin or the person who made this event can edit it.");
  // Who made it and who is going stay as they were.
  const event: EventItem = { ...old, ...cleanEvent(input) };
  return { ...data, events: data.events.map((e) => (e.id === id ? event : e)) };
}

export function deleteEvent(data: AppData, id: string): AppData {
  if (!can(currentPerson(data).role, "event.delete")) throw new ActionError("Only an admin can delete events.");
  if (!data.events.some((e) => e.id === id)) throw new ActionError("That event no longer exists.");
  return { ...data, events: data.events.filter((e) => e.id !== id) };
}

// Enrol or withdraw. People only ever change their own place.
export function setEnrolled(data: AppData, eventId: string, going: boolean, today: string = berlinToday()): AppData {
  const me = currentPerson(data);
  const event = data.events.find((e) => e.id === eventId);
  if (!event || !can(me.role, "event.rsvp", event)) throw new ActionError("You cannot enrol for this event.");
  if (event.date < today) throw new ActionError("This event has already taken place.");
  const others = event.rsvps.filter((id) => id !== me.id);
  const rsvps = going ? [...others, me.id] : others;
  return { ...data, events: data.events.map((e) => (e.id === eventId ? { ...e, rsvps } : e)) };
}

export function createPost(data: AppData, input: NewPost, id: string, now: Date = new Date()): AppData {
  const author = currentPerson(data);
  if (!canCreate(author.role, input.kind)) {
    throw new ActionError("Your role is not allowed to write this kind of entry.");
  }
  const post: Post = { ...cleanPost(input), id, authorId: author.id, createdAt: now.toISOString(), replies: [] };
  return { ...data, posts: [...data.posts, post] };
}

// Everyone edits their own name and about line. Nobody can change their role here.
export function updateProfile(data: AppData, input: ProfileChange): AppData {
  const { id } = currentPerson(data);
  const { name, about } = cleanProfile(input);
  return { ...data, people: data.people.map((p) => (p.id === id ? { ...p, name, about } : p)) };
}

export function changeRole(data: AppData, personId: string, role: Role): AppData {
  if (!can(currentPerson(data).role, "roles.manage")) {
    throw new ActionError("Only an admin can change roles.");
  }
  if (!ROLES.includes(role)) throw new ActionError("That role does not exist.");
  const target = data.people.find((p) => p.id === personId);
  if (!target) throw new ActionError("That person does not exist.");
  const admins = data.people.filter((p) => p.role === "admin");
  if (target.role === "admin" && role !== "admin" && admins.length === 1) {
    throw new ActionError("There must always be at least one admin.");
  }
  return {
    ...data,
    people: data.people.map((p) => (p.id === personId ? { ...p, role } : p)),
  };
}
