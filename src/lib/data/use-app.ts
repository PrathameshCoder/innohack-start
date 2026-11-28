"use client";

// Picks the backend once, when the app is built: with Supabase settings the app
// uses real accounts; without them it runs as the local demo with made-up logins.
import { useSyncExternalStore } from "react";
import type { AppState, DemoBackend, OnlineBackend } from "./backend.ts";
import { createDemoBackend } from "./demo-backend.ts";
import { createSupabaseBackend } from "./supabase-backend.ts";

// Next.js copies these into the browser code, so they are public by design.
const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ?? "";

export const backend: DemoBackend | OnlineBackend =
  url && key
    ? createSupabaseBackend(url, key)
    : createDemoBackend(
        () => (typeof window === "undefined" ? null : window.localStorage),
        () => (typeof window === "undefined" ? null : window.sessionStorage),
      );

const LOADING: AppState = { status: "loading" };
const onServer = () => LOADING;

export function useAppState(): AppState {
  return useSyncExternalStore(backend.subscribe, backend.getState, onServer);
}

// null until there is data to show.
export function useAppData() {
  const state = useAppState();
  return state.status === "ready" ? state : null;
}
