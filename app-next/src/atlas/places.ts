import type { Place } from '../market/geography';

/** Where a town is, from the app's own list of towns: no signal needed. Coordinates there are whole ten-thousandths of a degree. */
const UNIT = 10_000;
let index: Map<string, Place> | null = null;

export function placeOf(code: string): { latitude: number; longitude: number } | null {
  index ??= new Map((require('../market/places.json') as Place[]).map((place) => [place[0], place]));
  const place = index.get(code);
  return place ? { latitude: place[2] / UNIT, longitude: place[3] / UNIT } : null;
}
