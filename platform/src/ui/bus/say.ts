import { BUS_RULES as R } from '@/config/business-rules';
import { vector, type Point } from './network';

/** How people say where something is in Managua: in cuadras, "al lago", "al sur", "arriba" and "abajo". */
export type Way = 'lake' | 'south' | 'up' | 'down';
/** "2 al lago y 1 arriba", as numbers. Less than half a cuadra is nothing. */
export function blocks(from: Point, to: Point): Array<{ n: number; way: Way }> {
  const [north, east] = vector(from, to);
  const parts = [{ n: Math.round(Math.abs(north) / R.blockMetres), way: north > 0 ? 'lake' as const : 'south' as const }, { n: Math.round(Math.abs(east) / R.blockMetres), way: east > 0 ? 'up' as const : 'down' as const }];
  return parts.filter(({ n }) => n > 0).sort((a, b) => b.n - a.n);
}
/** Which way the bus goes when it leaves a stop: to know on which side of the street to wait. */
export function heads(road: readonly Point[]): Way | null {
  const [start, ...rest] = road;
  const ahead = start && (rest.find((point) => Math.hypot(...vector(start, point)) > R.blockMetres * 2) ?? rest.at(-1));
  if (!start || !ahead) return null;
  const [north, east] = vector(start, ahead);
  return Math.abs(north) > Math.abs(east) ? (north > 0 ? 'lake' : 'south') : east > 0 ? 'up' : 'down';
}
/** "4:45 am", from the minutes of the day. */
export const sayClock = (minutes: number): string => { const [h, m] = [Math.floor(minutes / 60) % 24, minutes % 60]; return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`; };
