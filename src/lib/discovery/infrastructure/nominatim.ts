// Geocoder using OpenStreetMap's Nominatim, at most one request a second.
// https://operations.osmfoundation.org/policies/nominatim/
import type { Geocoder } from "../application/geocoder.ts";
import { isPoint } from "../domain/rules.ts";
import { getJson, wait, type HttpOptions } from "./http.ts";

export function nominatim(options: HttpOptions = {}): Geocoder {
  const { sleep = wait } = options;
  return {
    async lookup(city, country) {
      await sleep(1100);
      const query = new URLSearchParams({ city, countrycodes: country.toLowerCase(), format: "jsonv2", limit: "1" });
      const answer = await getJson(`https://nominatim.openstreetmap.org/search?${query}`, { ...options, retries: 1 });
      const first = Array.isArray(answer) ? (answer[0] as { lat?: string; lon?: string } | undefined) : undefined;
      const latitude = Number(first?.lat);
      const longitude = Number(first?.lon);
      return first && isPoint(latitude, longitude) ? { latitude, longitude } : null;
    },
  };
}
