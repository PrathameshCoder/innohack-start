"use client";

import { useCallback, useSyncExternalStore } from "react";
import { toast } from "sonner";

const EMPTY: readonly string[] = [];
const cache = new Map<string, { raw: string | null; ids: readonly string[] }>();
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

function read(key: string): readonly string[] {
  try {
    const raw = window.localStorage.getItem(key);
    const previous = cache.get(key);
    if (previous?.raw === raw) return previous.ids;
    const value: unknown = raw ? JSON.parse(raw) : [];
    const ids = Array.isArray(value) && value.every((id) => typeof id === "string") ? (value as string[]) : EMPTY;
    cache.set(key, { raw, ids });
    return ids;
  } catch {
    return EMPTY;
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

// A personal shortlist on this device; it never changes an event's RSVP count.
export function useSavedEvents(personId: string) {
  const key = `start-hub:saved-events:${personId}`;
  const getSnapshot = useCallback(() => read(key), [key]);
  const saved = useSyncExternalStore(subscribe, getSnapshot, () => EMPTY);
  function toggle(id: string) {
    const current = read(key);
    const next = current.includes(id) ? current.filter((item) => item !== id) : [...current, id];
    try {
      window.localStorage.setItem(key, JSON.stringify(next));
      notify();
    } catch {
      toast.error("This browser couldn't save your shortlist. Please allow local storage.");
    }
  }
  return { saved, toggle };
}
