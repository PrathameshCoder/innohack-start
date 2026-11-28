// Reading and changing app data. Permissions are enforced here, not only in the
// buttons, so hiding a button is never the only protection.
import { ROLES, can } from "./permissions.ts";
import type { AppData, EventItem, Person, Post, Role } from "./types.ts";

export class ActionError extends Error {}

export function currentPerson(data: AppData): Person {
  const person = data.people.find((p) => p.id === data.currentPersonId);
  if (!person) throw new ActionError("The selected demo person does not exist.");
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
