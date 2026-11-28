// The orders results can be shown in. Unknown values go last.
import type { Found, Sort } from "./query.ts";

type Compare = (a: Found, b: Found) => number;

const byDate: Compare = (a, b) => a.event.start.localeCompare(b.event.start);
const LAST = "\uffff";

export const ORDERS: Record<Sort, Compare> = {
  date: byDate,
  distance: (a, b) => (a.distance ?? Infinity) - (b.distance ?? Infinity) || byDate(a, b),
  added: (a, b) => b.event.firstSeenAt.localeCompare(a.event.firstSeenAt) || byDate(a, b),
  deadline: (a, b) =>
    (a.event.registrationDeadline ?? LAST).localeCompare(b.event.registrationDeadline ?? LAST) || byDate(a, b),
};
