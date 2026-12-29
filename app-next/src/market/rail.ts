import { showcases } from './showcase.ts';

// Keep stable district IDs for gestures, shop logic and media. Only the strip changes order.
const first = ['mercado', 'salud', 'yavayago'];
const keys = showcases.map(item => item.key);
export const order = [...first, ...keys.filter(k => !first.includes(k))].map(k => keys.indexOf(k));
export const slots = first.length;
export const strip = [...order.slice(-slots), ...order, ...order.slice(0, slots)];

export function wrapStart(index: number) {
  return slots + ((index - slots) % order.length + order.length) % order.length;
}

export function revealDistrict(start: number, id: number | null) {
  if (id === null || strip.slice(start, start + slots).includes(id)) return start;
  const target = order.indexOf(id);
  return target < 0 ? start : wrapStart(target + slots - 1);
}

/** Rail and stage use the same width. Use the physical cell, including clones.
 * Null means the user came from the grid and the stream starts at Distritos. */
export function flightOrigin(index: number, offset: number) {
  return Math.min(1, Math.max(0, (index - offset + .5) / slots));
}

// Follow the same visible slot across a drag, including across either seam.
// A long press moves that slot. A tap still opens the district immediately.
export function followDistrict(from:number, to:number, selected:number|null) {
  const start=wrapStart(from);
  const next=wrapStart(to);
  if(start===next)return null;
  const visible=strip.slice(start,start+slots);
  const slot=selected===null?0:Math.max(0,visible.indexOf(selected));
  return {id:strip[next+slot]!,origin:flightOrigin(slot,0)};
}
