// How a discovered event is worded on screen. Plain functions, no screens.
import type { DiscoveredEvent } from "../domain/event.ts";

const DAY = /^\d{4}-\d{2}-\d{2}$/;

function safeZone(zone: string | null): string | undefined {
  if (!zone) return undefined;
  try {
    new Intl.DateTimeFormat("en-GB", { timeZone: zone });
    return zone;
  } catch {
    return undefined;
  }
}

// In the event's own time zone when it was published, otherwise in the reader's.
export function formatWhen(event: Pick<DiscoveredEvent, "start" | "end" | "timezone">): string {
  const { start, end } = event;
  const timed = !DAY.test(start);
  const zone = timed ? safeZone(event.timezone) : "UTC";
  const date = (value: string) =>
    new Intl.DateTimeFormat("en-GB", {
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: DAY.test(value) ? "UTC" : zone,
    }).format(new Date(value));
  const time = (value: string, withZone: boolean) =>
    new Intl.DateTimeFormat("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
      timeZone: zone,
      ...(withZone ? { timeZoneName: "short" as const } : {}),
    }).format(new Date(value));

  const first = date(start);
  const last = end ? date(end) : first;
  if (!timed) return last === first ? first : `${first} to ${last}`;
  if (!end || DAY.test(end)) {
    return last === first ? `${first}, ${time(start, true)}` : `${first}, ${time(start, true)} to ${last}`;
  }
  if (last === first) return `${first}, ${time(start, false)}–${time(end, true)}`;
  return `${first}, ${time(start, false)} to ${last}, ${time(end, true)}`;
}

export function countryName(code: string | null): string | null {
  if (!code) return null;
  try {
    return new Intl.DisplayNames(["en"], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
}

export function formatPrice(event: Pick<DiscoveredEvent, "isFree" | "priceMin" | "priceMax" | "currency">): string {
  if (event.isFree === true) return "Free";
  const { priceMin: low, priceMax: high, currency } = event;
  const amount = low ?? high;
  if (amount !== null && amount > 0 && currency) {
    const range = low !== null && high !== null && high > low ? `${low}–${high}` : `${amount}`;
    return `${currency} ${range}`;
  }
  return event.isFree === false ? "Paid" : "Price not given";
}

export const FORMAT_LABELS = { in_person: "In person", online: "Online", hybrid: "Hybrid" } as const;

export function formatPlace(event: Pick<DiscoveredEvent, "venue" | "city" | "country" | "format">): string {
  if (event.format === "online") return "Online";
  const area = [event.city, countryName(event.country)].filter(Boolean).join(", ");
  return event.venue ?? (area || "Place not given");
}
