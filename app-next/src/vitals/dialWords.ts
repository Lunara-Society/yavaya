import type { DialLook } from '../engine/dialScene.ts';
import { HAS_WORDS, meansOf, PLACE_WORDS, VITALS as W, WHEN_NOTES, WHO_WORDS } from '../words/vitals.ts';
import type { Heard } from './heardFacts.ts';
import { lookOf, meaningOf, partOf, SCALES, written, type Kind, type Measure, type Person, type Reading } from './vitalsFacts.ts';

/** What the instrument shows in each moment: its face, its hands, and what is written on it. */
export type Shown = { look: DialLook; marks: ReadonlyArray<{ part: number; text: string }>; upper: number | null; lower: number | null };

const evenly = (count: number, text: (i: number) => string) => Array.from({ length: count + 1 }, (_, i) => ({ part: i / count, text: text(i) }));

/** A reading, or as much of one as was heard. */
export function shownOf(measure: Heard, person: Person): Shown {
  const { kind, upper, lower } = measure;
  const { min, max, marks } = SCALES[kind];
  return {
    look: lookOf(kind, person, measure), marks: evenly(marks, (i) => String(min + ((max - min) * i) / marks)),
    upper: upper === undefined ? null : partOf(kind, upper), lower: lower === undefined ? null : partOf(kind, lower),
  };
}

/** Minutes that go by, on the same face: how many marks it has, and what is written at them. */
export type Why = 'again' | 'rest' | 'sweet';
const CLOCKS: Record<Why, { marks: number; between: number; each: number }> = { again: { marks: 6, between: 5, each: 10 }, rest: { marks: 5, between: 6, each: 1 }, sweet: { marks: 3, between: 5, each: 5 } };
export function shownWait(why: Why, part: number): Shown {
  const { marks, between, each } = CLOCKS[why];
  return { look: { marks, between, outer: [{ to: 1, tone: 4 }] }, marks: evenly(marks, (i) => String(i * each)), upper: Math.max(0, Math.min(1, part)), lower: null };
}

const MINUTE = 60;
export const clockOf = (seconds: number): string => { const left = Math.max(0, Math.ceil(seconds)); return `${Math.floor(left / MINUTE)}:${String(left % MINUTE).padStart(2, '0')}`; };

/** As it is written while it is being said: "128/—". */
export function partly(heard: Heard): string {
  if (heard.upper === undefined) return '';
  return heard.kind === 'pressure' && heard.lower === undefined ? `${heard.upper}/—` : written({ ...heard, upper: heard.upper });
}

/** As a person says it out loud. */
type Sayable = Pick<Measure, 'kind' | 'upper' | 'lower' | 'beyond'>;
const SAID: Record<Kind, (measure: Sayable) => string> = {
  pressure: ({ upper, lower }) => W.said.pressure(String(upper), String(lower ?? '')),
  sugar: ({ upper, beyond }) => (beyond ? W.said.beyond[beyond] : W.said.sugar(String(upper))),
  heat: ({ upper }) => W.said.heat(String(upper)),
  oxygen: ({ upper }) => W.said.oxygen(String(upper)),
};
export const saidOf = (measure: Sayable): string => SAID[measure.kind](measure);

const lower = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);
/** Who it is, in what changes the meaning of a number: "De 13 años o más, diabetes". */
export const aboutOf = ({ who, has }: Person): string => [WHO_WORDS[who], ...has.map((one) => lower(HAS_WORDS[one]))].join(', ');
/** What goes beside a number: when, where, the pulse, and how many it is the average of. */
export const noteOf = ({ when, place, pulse, of = 1 }: Measure): string => [when ? WHEN_NOTES[when] : '', place ? lower(PLACE_WORDS[place]) : '', pulse ? lower(W.pulse(pulse)) : '', of > 1 ? lower(W.average(of)) : ''].filter(Boolean).join(', ');

/** What a reading means, with the last one of its kind before it: a very high one is told differently the second time. */
export function toldOf(reading: Reading, person: Person, all: readonly Reading[]) {
  const before = all.filter(({ kind, person: whose, at, id }) => kind === reading.kind && whose === reading.person && id !== reading.id && at <= reading.at).sort((a, b) => b.at - a.at)[0];
  const { key, tone } = meaningOf(reading, person, before);
  return { key, tone, ...meansOf(key) };
}
