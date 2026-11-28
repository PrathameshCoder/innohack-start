// What the feed says about each source after a run.
import type { SourceId, SourceStatus } from "../domain/event.ts";
import type { ProviderResult } from "./provider.ts";

export interface Outcome {
  source: SourceId;
  result: ProviderResult | null; // null: the provider failed
  error: string | null;
}

export function statusOf(
  { source, result, error }: Outcome,
  counts: { fetched: number; published: number },
  now: string,
  before: SourceStatus | undefined,
): SourceStatus {
  const missed = result?.missed.length ?? 0;
  let note: string | null = null;
  if (!result) note = `Could not be reached. Showing saved events. ${error}`.slice(0, 300);
  else if (missed > 0) note = `${missed} cities could not be fetched. Showing saved events for them.`;
  return {
    source,
    state: !result ? "failed" : missed > 0 ? "partial" : "ok",
    ...counts,
    skipped: result?.skipped ?? 0,
    lastSuccessAt: result ? now : (before?.lastSuccessAt ?? null),
    note,
  };
}
