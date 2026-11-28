// The port for finding a city on the map.
import type { Point } from "../domain/rules.ts";

export interface Geocoder {
  // null: asked, and nothing was found. Rejects when it could not be asked.
  lookup(city: string, country: string): Promise<Point | null>;
}
