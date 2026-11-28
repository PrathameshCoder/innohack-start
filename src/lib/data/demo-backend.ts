// Demo mode: sample data in this browser's localStorage and three made-up logins.
// Who is logged in is kept per browser tab, so two tabs can show two roles at once.
import { changeRole, createPost, deleteEvent, saveEvent, setEnrolled, updateProfile } from "../core/actions.ts";
import { DEMO_ACCOUNTS, findAccount } from "../core/demo-accounts.ts";
import { ActionError } from "../core/validation.ts";
import type { AppData } from "../core/types.ts";
import type { AppState, DemoBackend } from "./backend.ts";
import { STORAGE_KEY, createStore, type Snapshot, type StorageLike } from "./store.ts";

export const SESSION_KEY = "start-hub:logged-in";

export interface SessionLike extends StorageLike {
  removeItem(key: string): void;
}

const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

export function createDemoBackend(
  getStorage: () => StorageLike | null,
  getSession: () => SessionLike | null,
): DemoBackend {
  const store = createStore(getStorage);
  const listeners = new Set<() => void>();
  let state: AppState | null = null;
  // The person logged in, also remembered in memory when the browser saves nothing.
  let personId: string | null | undefined;

  function loggedIn(): string | null {
    if (personId === undefined) {
      try {
        personId = getSession()?.getItem(SESSION_KEY) ?? null;
      } catch {
        personId = null;
      }
    }
    return personId;
  }

  function remember(id: string | null) {
    personId = id;
    try {
      if (id === null) getSession()?.removeItem(SESSION_KEY);
      else getSession()?.setItem(SESSION_KEY, id);
    } catch {
      // The login then lasts until the page is reloaded.
    }
  }

  function toState(snapshot: Snapshot): AppState {
    const id = loggedIn();
    if (!id || !snapshot.data.people.some((p) => p.id === id)) return { status: "signed-out" };
    return {
      status: "ready",
      data: { ...snapshot.data, currentPersonId: id },
      problem: snapshot.problem,
      email: DEMO_ACCOUNTS.find((a) => a.personId === id)?.email ?? null,
    };
  }

  const read = () => (state ??= toState(store.load()));

  function publish(next: AppState) {
    state = next;
    listeners.forEach((listener) => listener());
  }

  // Throws before anything is saved if the change is not allowed.
  function apply(change: (data: AppData) => AppData, mustBeSaved = false) {
    const now = read();
    if (now.status !== "ready") throw new ActionError("Please log in first.");
    const saved = store.save(change(now.data));
    if (mustBeSaved && saved.problem !== null) {
      throw new ActionError("This browser has no room to save the picture. Reset the demo or leave the picture out.");
    }
    publish(toState(saved));
  }

  return {
    mode: "demo",
    getState: read,
    subscribe(listener) {
      listeners.add(listener);
      // Keep two open tabs in step.
      const onStorage = (event: StorageEvent) => {
        if (event.key === STORAGE_KEY || event.key === null) publish(toState(store.load()));
      };
      globalThis.addEventListener?.("storage", onStorage);
      return () => {
        listeners.delete(listener);
        globalThis.removeEventListener?.("storage", onStorage);
      };
    },
    async signIn(email, password) {
      const account = findAccount(email, password);
      if (!account) throw new ActionError("Wrong email or password. Use one of the demo accounts.");
      remember(account.personId);
      publish(toState(store.load()));
    },
    async signOut() {
      remember(null);
      publish({ status: "signed-out" });
    },
    reset: () => publish(toState(store.reset())),
    change: async (update) => apply((data) => update(data, newId())),
    saveEvent: async (id, input) => apply((data) => saveEvent(data, id, input, newId())),
    deleteEvent: async (id) => apply((data) => deleteEvent(data, id)),
    setEnrolled: async (eventId, going) => apply((data) => setEnrolled(data, eventId, going)),
    createPost: async (input) => apply((data) => createPost(data, input, newId()), Boolean(input.image)),
    updateProfile: async (input) => apply((data) => updateProfile(data, input)),
    changeRole: async (id, role) => apply((data) => changeRole(data, id, role)),
  };
}
