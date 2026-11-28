// Data access. Everything the app saves goes through DataStore, so a database can
// replace localStorage later without touching the screens.
import { createSampleData } from "../core/sample-data.ts";
import { ROLES } from "../core/permissions.ts";
import type { AppData } from "../core/types.ts";

export const STORAGE_KEY = "start-hub:data";

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

// "unreadable": something is saved but cannot be used.
// "unavailable": the browser will not save anything.
export type Problem = "unreadable" | "unavailable" | null;

export interface Snapshot {
  data: AppData;
  problem: Problem;
}

export interface DataStore {
  load(): Snapshot;
  save(data: AppData): Snapshot;
  reset(): Snapshot;
}

type Loose = Record<string, unknown>;

const isObject = (value: unknown): value is Loose => typeof value === "object" && value !== null;
const hasStrings = (value: unknown, keys: string[]) =>
  isObject(value) && keys.every((key) => typeof value[key] === "string");
const isList = (value: unknown, test: (item: unknown) => boolean) => Array.isArray(value) && value.every(test);
// Data saved by an earlier version of the app does not have these fields.
const isOptionalString = (value: unknown) => value === undefined || value === null || typeof value === "string";

export function isAppData(value: unknown): value is AppData {
  if (!isObject(value) || value.version !== 1) return false;
  const peopleOk = isList(
    value.people,
    (p) => hasStrings(p, ["id", "name", "role"]) && (ROLES as readonly string[]).includes((p as Loose).role as string),
  );
  const eventsOk = isList(
    value.events,
    (e) =>
      hasStrings(e, ["id", "title", "date", "startTime", "place", "description", "visibility"]) &&
      isOptionalString((e as Loose).createdBy) &&
      isList((e as Loose).rsvps, (id) => typeof id === "string"),
  );
  const postsOk = isList(
    value.posts,
    (p) =>
      hasStrings(p, ["id", "kind", "title", "body", "authorId", "createdAt"]) &&
      isOptionalString((p as Loose).image) &&
      isList((p as Loose).replies, (r) => hasStrings(r, ["id", "authorId", "body", "createdAt"])),
  );
  const pitchesOk = isList(
    value.pitches,
    (p) =>
      hasStrings(p, ["id", "team", "oneLiner", "problem", "stage", "authorId", "createdAt"]) &&
      isList((p as Loose).ready, (r) => typeof r === "string") &&
      isList((p as Loose).feedback, (f) => hasStrings(f, ["id", "authorId", "strength", "improve", "createdAt"])),
  );
  const boardOk = isList(
    value.board,
    (b) =>
      hasStrings(b, ["id", "kind", "title", "details", "authorId", "createdAt"]) &&
      isList((b as Loose).tags, (t) => typeof t === "string") &&
      isList((b as Loose).responses, (r) => typeof r === "string"),
  );
  if (!peopleOk || !eventsOk || !postsOk || !pitchesOk || !boardOk) return false;
  return (value.people as Loose[]).some((p) => p.id === value.currentPersonId);
}

// Data saved before the pitch room and the board existed gets their sample entries.
function upgrade(saved: unknown): unknown {
  if (!isObject(saved)) return saved;
  const { pitches, board } = createSampleData();
  return { ...saved, pitches: saved.pitches ?? pitches, board: saved.board ?? board };
}

export function createStore(getStorage: () => StorageLike | null): DataStore {
  function write(data: AppData): Snapshot {
    try {
      const storage = getStorage();
      if (!storage) return { data, problem: "unavailable" };
      storage.setItem(STORAGE_KEY, JSON.stringify(data));
      return { data, problem: null };
    } catch {
      return { data, problem: "unavailable" };
    }
  }

  return {
    load() {
      let text: string | null;
      try {
        const storage = getStorage();
        if (!storage) return { data: createSampleData(), problem: "unavailable" };
        text = storage.getItem(STORAGE_KEY);
      } catch {
        return { data: createSampleData(), problem: "unavailable" };
      }
      if (text === null) return write(createSampleData());
      try {
        const parsed = upgrade(JSON.parse(text));
        if (isAppData(parsed)) return { data: parsed, problem: null };
      } catch {
        // Falls through: the saved text is not JSON.
      }
      // Leave the saved text alone until the person changes or resets something.
      return { data: createSampleData(), problem: "unreadable" };
    },
    save: write,
    reset: () => write(createSampleData()),
  };
}
