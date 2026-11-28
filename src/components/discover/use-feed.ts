"use client";

// Loading the published event list, with a way to try again.

import { useEffect, useState } from "react";
import type { Feed } from "@/lib/discovery/domain/event";
import { loadFeed } from "@/lib/discovery/presentation/feed";

type State =
  { status: "loading" } | { status: "error"; message: string } | { status: "ready"; feed: Feed; now: number };

export function useFeed() {
  const [state, setState] = useState<State>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const stop = new AbortController();
    loadFeed(stop.signal).then(
      (feed) => setState({ status: "ready", feed, now: Date.now() }),
      (error: Error) => {
        if (!stop.signal.aborted) setState({ status: "error", message: error.message });
      },
    );
    return () => stop.abort();
  }, [attempt]);

  function retry() {
    setState({ status: "loading" });
    setAttempt((count) => count + 1);
  }

  return { state, retry };
}
