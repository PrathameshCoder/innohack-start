// Polite requests: a time limit, a few retries with growing pauses, and waiting
// when a provider asks us to slow down.
export interface HttpOptions {
  fetcher?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
  timeoutMs?: number;
  retries?: number;
}

export const USER_AGENT = "start-hub-event-sync/1.0";
export const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

class Permanent extends Error {}

export async function getJson(url: string, options: HttpOptions = {}): Promise<unknown> {
  const { fetcher = fetch, sleep = wait, timeoutMs = 20_000, retries = 3 } = options;
  for (let attempt = 0; ; attempt += 1) {
    let pause = 1000 * 2 ** attempt;
    try {
      const response = await fetcher(url, {
        headers: { accept: "application/json", "user-agent": USER_AGENT },
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (response.ok) return await response.json();
      if (response.status === 429) {
        const asked = Number(response.headers.get("retry-after"));
        // A very long wait is better left to the next run.
        if (asked > 60) throw new Permanent(`${url} asks to wait ${asked} seconds`);
        if (asked > 0) pause = asked * 1000;
      } else if (response.status < 500) {
        throw new Permanent(`${url} answered ${response.status}`);
      }
      throw new Error(`${url} answered ${response.status}`);
    } catch (error) {
      if (error instanceof Permanent || attempt >= retries) throw error;
      await sleep(pause);
    }
  }
}

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export function listAt(body: unknown, key: string, from: string): unknown[] {
  if (isRecord(body) && Array.isArray(body[key])) return body[key] as unknown[];
  throw new Error(`${from} sent an answer without a "${key}" list`);
}
