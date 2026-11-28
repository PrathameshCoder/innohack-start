// What the screens need from "somewhere that keeps the data". There are two:
// demo-backend.ts (this browser only) and supabase-backend.ts (accounts and a
// shared database). Screens use this shape and do not care which one is running.
import type { EventInput, NewPost, ProfileChange } from "../core/validation.ts";
import type { AppData, Role } from "../core/types.ts";
import type { Problem } from "./store.ts";

export type AppState =
  | { status: "loading" }
  | { status: "signed-out" }
  | { status: "error"; message: string }
  | { status: "ready"; data: AppData; problem: Problem; email: string | null };

// Small interfaces, so a screen or a test can ask for only what it uses.
export interface StateSource {
  subscribe(listener: () => void): () => void;
  getState(): AppState;
}

// All actions below reject with an ActionError that can be shown to the person.
export interface SessionActions {
  signIn(email: string, password: string): Promise<void>;
  signOut(): Promise<void>;
}

export interface EventActions {
  saveEvent(id: string | null, input: EventInput): Promise<void>;
  deleteEvent(id: string): Promise<void>;
  setEnrolled(eventId: string, going: boolean): Promise<void>;
}

export interface PostActions {
  createPost(input: NewPost): Promise<void>;
}

export interface PeopleActions {
  updateProfile(input: ProfileChange): Promise<void>;
  changeRole(personId: string, role: Role): Promise<void>;
}

export interface Backend extends StateSource, SessionActions, EventActions, PostActions, PeopleActions {}

export interface DemoBackend extends Backend {
  mode: "demo";
  reset(): void;
  // For the features that exist in the local demo only. The change itself must
  // check permissions (see core/features.ts).
  change(update: (data: AppData, newId: string) => AppData): Promise<void>;
}

export interface OnlineBackend extends Backend {
  mode: "online";
  // "confirm-email" when the account has to be confirmed before the first login.
  signUp(name: string, email: string, password: string): Promise<"signed-in" | "confirm-email">;
  retry(): void;
}
