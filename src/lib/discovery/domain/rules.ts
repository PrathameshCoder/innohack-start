// The domain rules, one file per subject. This is their shared front door.
export { cleanText, cleanUrl, plain } from "./text.ts";
export { cleanDate, dayOf, endsAt, isUpcoming } from "./dates.ts";
export { classify } from "./categories.ts";
export { deduplicate } from "./duplicates.ts";
export { distanceKm, isPoint, type Point } from "./geo.ts";
