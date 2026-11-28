// The event sources in use. To add one, write an adapter that implements
// EventProvider and list it in defaultProviders; nothing else changes.
import type { EventProvider } from "../application/provider.ts";
import type { HttpOptions } from "./http.ts";
import { founderCal } from "./providers/foundercal.ts";
import { hackalendar } from "./providers/hackalendar.ts";
import { hackTrack } from "./providers/hacktrack.ts";

export { founderCal, fromFounderCal } from "./providers/foundercal.ts";
export { hackalendar, fromHackalendar } from "./providers/hackalendar.ts";
export { hackTrack, fromHackTrack } from "./providers/hacktrack.ts";

export const defaultProviders = (options: HttpOptions = {}): EventProvider[] => [
  founderCal(options),
  hackalendar(options),
  hackTrack(options),
];
