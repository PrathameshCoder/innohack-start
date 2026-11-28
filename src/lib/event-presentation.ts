import type { EventItem } from "./core/types";

export const EVENT_CATEGORIES = ["All events", "Connect", "Build", "Pitch", "Members"] as const;
export type EventCategory = (typeof EVENT_CATEGORIES)[number];
export type EventStyle = "connect" | "build" | "pitch" | "members";

// Presentation hints only. Access decisions stay in the core permission rules.
export function eventPresentation(event: EventItem): { category: EventCategory; style: EventStyle; headline: string } {
  if (event.visibility === "members") return { category: "Members", style: "members", headline: "BETTER\nTOGETHER." };
  if (/pitch/i.test(event.title)) return { category: "Pitch", style: "pitch", headline: "BIG IDEAS.\nMIC ON." };
  if (/sprint|workshop|hack|build/i.test(event.title))
    return { category: "Build", style: "build", headline: "MAKE\nSOMETHING\nHAPPEN." };
  return { category: "Connect", style: "connect", headline: "GOOD PEOPLE.\nGOOD ENERGY." };
}

export function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => [...word][0] ?? "")
    .join("")
    .toUpperCase();
}

export function eventWebsite(link: string | null): string | null {
  if (!link) return null;
  try {
    const url = new URL(link);
    return ["http:", "https:"].includes(url.protocol) && !url.hostname.endsWith(".invalid") ? url.href : null;
  } catch {
    return null;
  }
}
