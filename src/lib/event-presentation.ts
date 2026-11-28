import type { EventItem } from "./core/types";

export const EVENT_CATEGORIES = ["All events", "Connect", "Build", "Pitch", "Members"] as const;
export type EventCategory = (typeof EVENT_CATEGORIES)[number];
export type EventStyle = "connect" | "build" | "pitch" | "members";

const HEADLINES: Record<EventStyle, readonly string[]> = {
  connect: ["GOOD PEOPLE.\nGOOD ENERGY.", "COME\nSAY\nHELLO.", "NEW FACES.\nNEW IDEAS."],
  build: ["MAKE\nSOMETHING\nHAPPEN.", "BUILD IT\nTOGETHER.", "FROM IDEA\nTO DEMO."],
  pitch: ["BIG IDEAS.\nMIC ON.", "YOUR TURN\nTO PITCH.", "SAY IT\nOUT LOUD."],
  members: ["BETTER\nTOGETHER.", "OUR OWN\nROOM.", "PLANS IN\nMOTION."],
};

// The same event always gets the same number, so its poster never changes.
export function posterSeed(id: string): number {
  let seed = 0;
  for (const char of id) seed = (seed * 31 + char.charCodeAt(0)) >>> 0;
  return seed;
}

// Presentation hints only. Access decisions stay in the core permission rules.
export function eventPresentation(event: EventItem): { category: EventCategory; style: EventStyle; headline: string } {
  const choose = (category: EventCategory, style: EventStyle) => ({
    category,
    style,
    headline: HEADLINES[style][Math.floor(posterSeed(event.id) / 6) % HEADLINES[style].length],
  });
  if (event.visibility === "members") return choose("Members", "members");
  if (/pitch/i.test(event.title)) return choose("Pitch", "pitch");
  if (/sprint|workshop|hack|build/i.test(event.title)) return choose("Build", "build");
  return choose("Connect", "connect");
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
