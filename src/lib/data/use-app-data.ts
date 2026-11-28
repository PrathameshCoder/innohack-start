"use client";

// Connects the screens to the data store. This is the only file that touches
// the browser's storage object.
import { useSyncExternalStore } from "react";
import { createStore, STORAGE_KEY, type Snapshot } from "./store.ts";
import type { AppData } from "../core/types.ts";

const store = createStore(() => (typeof window === "undefined" ? null : window.localStorage));

let snapshot: Snapshot | null = null;
const listeners = new Set<() => void>();

function publish(next: Snapshot) {
  snapshot = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // Keep two open tabs in step.
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY || event.key === null) publish(store.load());
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

const read = () => (snapshot ??= store.load());
const readOnServer = () => null;

// null while the page is still loading.
export function useAppData(): Snapshot | null {
  return useSyncExternalStore(subscribe, read, readOnServer);
}

export function updateData(change: (data: AppData) => AppData) {
  publish(store.save(change(read().data)));
}

export function resetDemo() {
  publish(store.reset());
}
