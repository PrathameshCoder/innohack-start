"use client";

import { useEffect } from "react";

// Registers public/sw.js so the installed app also opens without a connection.
export function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
    navigator.serviceWorker.register(`${base}/sw.js`, { scope: `${base}/` }).catch((error) => {
      console.warn("Offline support is not available:", error);
    });
  }, []);
  return null;
}
