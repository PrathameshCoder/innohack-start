// Demo mode: sample data in this browser's localStorage, with a role switcher.
import { changeRole, createPost, updateProfile, viewAs } from "../core/actions.ts";
import type { AppData } from "../core/types.ts";
import type { AppState, DemoBackend } from "./backend.ts";
import { STORAGE_KEY, createStore, type Snapshot, type StorageLike } from "./store.ts";

const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

export function createDemoBackend(getStorage: () => StorageLike | null): DemoBackend {
  const store = createStore(getStorage);
  const listeners = new Set<() => void>();
  let state: (AppState & { status: "ready" }) | null = null;

  const ready = (snapshot: Snapshot) => ({ status: "ready" as const, ...snapshot, email: null });
  const read = () => (state ??= ready(store.load()));

  function publish(snapshot: Snapshot) {
    state = ready(snapshot);
    listeners.forEach((listener) => listener());
  }

  // Throws before anything is saved if the change is not allowed.
  const apply = (change: (data: AppData) => AppData) => publish(store.save(change(read().data)));

  return {
    mode: "demo",
    getState: read,
    subscribe(listener) {
      listeners.add(listener);
      // Keep two open tabs in step.
      const onStorage = (event: StorageEvent) => {
        if (event.key === STORAGE_KEY || event.key === null) publish(store.load());
      };
      globalThis.addEventListener?.("storage", onStorage);
      return () => {
        listeners.delete(listener);
        globalThis.removeEventListener?.("storage", onStorage);
      };
    },
    viewAs: (personId) => apply((data) => viewAs(data, personId)),
    reset: () => publish(store.reset()),
    createPost: async (input) => apply((data) => createPost(data, input, newId())),
    updateProfile: async (input) => apply((data) => updateProfile(data, input)),
    changeRole: async (personId, role) => apply((data) => changeRole(data, personId, role)),
  };
}
