import type { HouseLook } from '../engine/housesScene';
import { clock, hourWords } from '../salud/careFacts';
import { atHour } from '../words/hours';
import { SUNRISE as W } from '../words/sunrise';
import { byHere, sunDay, theirMinute, timeOf, type SunState, type TheirSun } from './sunFacts';

/** How somebody's window stands, in words and as a house. Hours are said on this phone's clock, with the one over there when it is another. */
const DAY_MS = 86_400_000;
const longDay = (day: Date) => day.toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' });

/** "ayer a las 6:52 a. m.", "el lunes 21 de diciembre". */
function lastWords(iso: string, now: Date): string {
  const at = new Date(iso);
  const hour = atHour(hourWords(clock(at)));
  if (sunDay(at) === sunDay(now)) return `hoy ${hour}`;
  return sunDay(at) === sunDay(new Date(now.getTime() - DAY_MS)) ? `ayer ${hour}` : `el ${longDay(at)}`;
}

/** The same, as a house: its window lit, half lit when somebody has talked to them, dark, or with its shutters closed. */
const LIGHT: Record<SunState, number> = { up: 1, spoke: 0.55, waiting: 0, late: 0, resting: 0 };
export const homeOf = (sun: TheirSun): HouseLook => ({ light: LIGHT[sun.state], shut: sun.state === 'resting' });

export function stateWords(sun: TheirSun, now: Date): { main: string; more: string[] } {
  const there = theirMinute(sun.timeZone, now);
  const S = W.state;
  const main = {
    up: () => S.up(hourWords(clock(new Date(sun.lastAt)))),
    waiting: () => S.waiting(hourWords(timeOf(byHere(sun, now)))),
    late: () => S.late,
    spoke: () => S.spoke(sun.spoke?.name ?? '', sun.name),
    resting: () => S.resting(longDay(new Date(`${sun.restUntil}T12:00:00`))),
  }[sun.state]();
  return {
    main: sun.callAt && sun.state === 'up' ? W.wantsCall(sun.name) : main,
    more: [
      ...(sun.callAt && sun.state === 'up' ? [main] : []),
      ...(sun.state === 'late' ? [S.lateSince(lastWords(sun.lastAt, now))] : []),
      ...(there === null ? [] : [W.overThere(hourWords(timeOf(there)))]),
    ],
  };
}
