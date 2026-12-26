import { BUS_RULES as R } from '@/config/business-rules';
import type { Point } from './network';

/** What the telephone remembers of the buses: the places that they chose, and nothing of where they were (docs/BUS.md). */
export type Known = { name: string; near: string; kind: string; at: Point };
const KEY = 'yavaya.bus';
export function known(): Known[] {
  try { const kept: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]'); return Array.isArray(kept) ? (kept as Known[]).filter(({ name, at }) => typeof name === 'string' && Array.isArray(at)).slice(0, R.remembers) : []; } catch { return []; }
}
export function remember(place: Known): Known[] {
  const now = [{ name: place.name, near: place.near, kind: place.kind, at: place.at }, ...known().filter(({ name, near }) => name !== place.name || near !== place.near)].slice(0, R.remembers);
  try { localStorage.setItem(KEY, JSON.stringify(now)); } catch { /* A telephone that keeps nothing still finds buses. */ }
  return now;
}
export const forget = (): void => { try { localStorage.removeItem(KEY); } catch { /* There was nothing. */ } };
