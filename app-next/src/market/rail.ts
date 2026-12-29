import { showcases } from './showcase.ts';

// Keep stable district IDs for gestures, shop logic and media. Only the strip changes order.
const first = ['salud', 'mercado', 'yavayago'];
const keys = showcases.map(item => item.key);
export const order = [...first, ...keys.filter(k => !first.includes(k))].map(k => keys.indexOf(k));
export const slots = first.length;
const center = Math.floor(slots / 2);
export const strip = [...order.slice(-slots), ...order, ...order.slice(0, slots)];

export function wrapStart(index: number) {
  // Keep the centre on a real cell so both seams have room for another swipe.
  const firstStart = slots - center;
  return firstStart + ((index - firstStart) % order.length + order.length) % order.length;
}

export function revealDistrict(start: number, id: number | null) {
  if (id === null) return start;
  const target = order.indexOf(id);
  return target < 0 ? start : target + slots - center;
}

/** Rail and stage use the same width. Use the physical cell, including clones.
 * Null means the user came from the grid and the stream starts at Distritos. */
export function flightOrigin(index: number, offset: number) {
  return Math.min(1, Math.max(0, (index - offset + .5) / slots));
}

// Derive the film from the final physical position, even after a fast
// fling interrupted by a second drag. A tap still opens immediately.
export function followDistrict(to:number, selected:number|null) {
  const id=strip[wrapStart(to)+center]!;
  return id===selected ? null : {id,origin:flightOrigin(center,0)};
}
