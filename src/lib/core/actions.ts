// Reading and changing app data. Permissions are enforced here, not only in the
// buttons. With a database, supabase/schema.sql enforces the same rules on the server.
import { ROLES, can, canCreate } from "./permissions.ts";
import { ActionError, cleanPost, cleanProfile, type NewPost, type ProfileChange } from "./validation.ts";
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

// The demo role switcher: look at the app as another sample person.
export function viewAs(data: AppData, personId: string): AppData {
  if (!data.people.some((p) => p.id === personId)) {
    throw new ActionError("That demo person does not exist.");
  }
  return { ...data, currentPersonId: personId };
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
