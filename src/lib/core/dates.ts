// Event dates and times are Europe/Berlin wall-clock values. Formatting them must
// not depend on the time zone of the phone that shows them.
export const TIME_ZONE = "Europe/Berlin";

// Today's date in Berlin as YYYY-MM-DD.
export function berlinToday(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

// "2026-12-05" -> "Sat, 5 Dec 2026". Read and printed as UTC, so the day never shifts.
export function formatDate(date: string): string {
  const value = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(value.getTime())) return date;
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "UTC",
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(value);
}

export function formatTimeRange(startTime: string, endTime: string | null): string {
  return endTime ? `${startTime}–${endTime}` : startTime;
}

// When a post was written, shown in Berlin time.
export function formatStamp(iso: string): string {
  const value = new Date(iso);
  if (Number.isNaN(value.getTime())) return iso;
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: TIME_ZONE,
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(value);
}
