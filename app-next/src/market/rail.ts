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
