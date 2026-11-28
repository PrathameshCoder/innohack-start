// Ask and offer: "I need a designer" meets "I can help with pitch decks".

import { currentPerson } from "../actions.ts";
import { can } from "../permissions.ts";
import { ActionError, cleanEntry, type EntryInput } from "../validation.ts";
import type { AppData, BoardEntry } from "../types.ts";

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
