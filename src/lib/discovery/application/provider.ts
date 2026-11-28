// The port every event source implements. Add a provider by writing one of these
// and listing it in tools/sync-events.mjs; nothing else changes.
import type { ProviderEvent, SourceId } from "../domain/event.ts";

export interface ProviderResult {
  events: ProviderEvent[];
  skipped: number; // records that could not be used
  // Cities that could not be fetched: their saved events are kept.
  missed: string[];
}

export interface EventProvider {
  id: SourceId;
  fetchEvents(): Promise<ProviderResult>;
}
