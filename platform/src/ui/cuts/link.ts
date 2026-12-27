import { CUT_RULES, CUT_UNITS, isBlade, isCutThing, isCutUnit, type Blade, type CutThing, type CutUnit } from '@/config/cuts';
import type { Piece } from './plan';

/**
 * A job of cutting, in the address of its page (docs/CUTS.md): Roxi opens it already filled in, and somebody sends theirs to whoever
 * is going to cut. It goes after the "#", which a browser never sends: only numbers, and we do not see them either.
 */
export const CUTS_PAGE = '/cortes';
export type Job = { thing: CutThing; unit: CutUnit; bar: number; blade: Blade; pieces: readonly Piece[] };

/** What the page opens with: the rebar of a small job. */
export const FIRST_JOB: Job = { thing: 'rod', unit: 'm', bar: 60_000, blade: 'disc', pieces: [{ length: 12_000, count: 8 }, { length: 8_500, count: 5 }] };

/** "8x12000". Rejects "8x", "x12000" and "-8x12000". Tester: https://regex101.com/?flavor=javascript&regex=%5E%28%5Cd%7B1%2C3%7D%29x%28%5Cd%7B1%2C7%7D%29%24 */
const PIECE = /^(\d{1,3})x(\d{1,7})$/;
const goodLength = (length: number): boolean => Number.isInteger(length) && length > 0 && length <= CUT_RULES.longest;

export const jobAt = ({ thing, unit, bar, blade, pieces }: Job): string =>
  `${CUTS_PAGE}#${new URLSearchParams({ que: thing, en: unit, de: String(bar), con: blade, corta: pieces.map(({ length, count }) => `${count}x${length}`).join('.') })}`;

export function readJob(hash: string): Job | null {
  const said = new URLSearchParams(hash.replace('#', ''));
  const [thing, unit, blade, bar] = [said.get('que'), said.get('en'), said.get('con'), Number(said.get('de'))];
  if (!isCutThing(thing) || !isCutUnit(unit) || !isBlade(blade) || !goodLength(bar)) return null;
  const pieces = (said.get('corta') ?? '').split('.').slice(0, CUT_RULES.lines).map((one) => PIECE.exec(one)).filter((one) => one !== null).map((one) => ({ count: Number(one[1]), length: Number(one[2]) })).filter(({ length, count }) => goodLength(length) && count > 0);
  return pieces.length && pieces.reduce((sum, { count }) => sum + count, 0) <= CUT_RULES.pieces ? { thing, unit, bar, blade, pieces } : null;
}

/** "1.20", "85", "1 1/2": what is written in a box, in the unit of the page; NaN when it is no length. */
export function lengthOf(text: string, unit: CutUnit): number {
  const said = text.trim().replace(',', '.');
  const parts = FRACTION.exec(said);
  const value = parts ? Number(parts[1] ?? 0) + Number(parts[2]) / Number(parts[3]) : NUMBER.test(said) ? Number(said) : Number.NaN;
  const length = Math.round(value * CUT_UNITS[unit]);
  return goodLength(length) ? length : Number.NaN;
}
/** A number with its decimals. Matches "1.20" and "85"; rejects "1.2.3", "-1" and "". Tester: https://regex101.com/?flavor=javascript&regex=%5E%5Cd%7B1%2C5%7D%28%3F%3A%5C.%5Cd%7B0%2C4%7D%29%3F%24 */
const NUMBER = /^\d{1,5}(?:\.\d{0,4})?$/;
/** A fraction, as inches are read. Matches "3/4" and "10 1/2"; rejects "1/0". Tester: https://regex101.com/?flavor=javascript&regex=%5E%28%3F%3A%28%5Cd%7B1%2C4%7D%29%5Cs%2B%29%3F%28%5Cd%7B1%2C2%7D%29%5C%2F%28%5B1-9%5D%5Cd%3F%29%24 */
const FRACTION = /^(?:(\d{1,4})\s+)?(\d{1,2})\/([1-9]\d?)$/;

const DECIMALS: Readonly<Record<CutUnit, number>> = { m: 3, cm: 1, in: 2, ft: 2 };
/** "6", "1.20", "0.853", "85", "10.5": to the millimetre, and no more figures than it needs. */
export function sayLength(length: number, unit: CutUnit): string {
  const figures = 10 ** DECIMALS[unit];
  const text = String(Math.round((length * figures) / CUT_UNITS[unit]) / figures);
  // Metres have two figures after the point, as people say them: "uno veinte" is 1.20.
  return unit === 'm' && text.includes('.') ? text.padEnd(text.indexOf('.') + 3, '0') : text;
}
