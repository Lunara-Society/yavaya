import type { Glow, Pose, Spot } from '../engine/insideScene.ts';
import { GUIDES, INSIDE as W, PARTS, THINGS, TROUBLES, type Guide, type GuideId, type PageId, type Step, type Thing, type To } from '../words/inside.ts';

/** What "Por dentro" knows: where one is in a guide, how the machine stands there, and the sums about water and gas. No screen. */
export type View = 'whole' | 'inside' | 'apart';
/** A guide, and how far into it. Before its first step is the fault itself. */
export type Place = { guide: GuideId; step: number };
export const FAULT = -1;
export type Page = { kind: 'home' } | { kind: 'part'; part: string } | { kind: 'guide'; path: readonly Place[] } | { kind: 'done' | 'help'; path: readonly Place[] } | { kind: PageId };
/** How the scene has to stand. */
export type Stand = { pose: Pose; part: string | null; glow: Readonly<Record<string, Glow>>; run: number };

export const beginning = (guide: GuideId): Place => ({ guide, step: GUIDES[guide].shows || GUIDES[guide].need ? FAULT : 0 });
export const stepAt = ({ guide, step }: Place): Step | null => GUIDES[guide].steps[step] ?? null;

/** How the machine stands at a step: each step only says what it changes. */
export function standAt({ guide, step }: Place): Stand {
  const { shows, steps } = GUIDES[guide];
  if (step === FAULT) return { pose: { open: 1, ...shows?.pose }, part: shows?.part ?? null, glow: shows?.glow ?? {}, run: 0 };
  const now = steps[step]!;
  return { pose: { open: 1, ...Object.assign({}, ...steps.slice(0, step + 1).map(({ pose }) => pose)) as Pose }, part: now.part ?? null, glow: now.glow ?? {}, run: now.run ?? 0 };
}

const VIEWS: Record<View, Pose> = { whole: {}, inside: { open: 1 }, apart: { open: 1, apart: 1 } };
export const standIn = (view: View, part: string | null = null): Stand => ({ pose: VIEWS[view], part, glow: {}, run: 0 });

/** Where an answer leads from here. A guide that is gone into again begins anew. */
export function follow(path: readonly Place[], to: To): Page {
  const here = path.at(-1)!;
  // With gas there is nobody to write to: there is somebody to call, from outside.
  if (to === 'help' && GUIDES[here.guide].thing === 'gas') return { kind: 'smell' };
  if (to === 'done' || to === 'help') return { kind: to, path };
  if (to !== 'next') return { kind: 'guide', path: [...path, { guide: to, step: GUIDES[to].shows ? FAULT : 0 }] };
  const after = { ...here, step: here.step + 1 };
  return stepAt(after) ? { kind: 'guide', path: [...path, after] } : { kind: 'done', path };
}
export const back = (path: readonly Place[]): Page => (path.length > 1 ? { kind: 'guide', path: path.slice(0, -1) } : { kind: 'home' });

/** What was tried, in order, for whoever comes to help. */
export const tried = (path: readonly Place[]): Guide[] => [...new Set(path.map(({ guide }) => guide))].map((id) => GUIDES[id]);

const isGuide = (id: string): id is GuideId => Object.hasOwn(GUIDES, id);
const isThing = (id: string): id is Thing => (THINGS as readonly string[]).includes(id);
const PAGES: Record<PageId, Thing> = { drops: 'tap', weigh: 'gas', smell: 'gas' };
/** What it was opened with: a machine ("tap"), a page of its own ("weigh"), a guide ("dye"), or a step of one ("dye.3"). */
export function startOf(start: string | undefined): { thing: Thing; page: Page } {
  const [id = '', step] = (start ?? '').split('.');
  if (isGuide(id)) {
    const place = { guide: id, step: Number(step) };
    return { thing: GUIDES[id].thing, page: { kind: 'guide', path: [stepAt(place) ? place : beginning(id)] } };
  }
  if (Object.hasOwn(PAGES, id)) return { thing: PAGES[id as PageId], page: { kind: id as PageId } };
  return { thing: isThing(id) ? id : 'toilet', page: { kind: 'home' } };
}

/** What somebody says that has a page of its own, the most pressing first. Words as in words/ask.ts. */
const SAID: readonly { words: readonly string[]; with: string; title?: string; line?: string }[] = [
  { words: ['huele gas', 'olor gas', 'fuga gas', 'escap* gas'], with: 'smell', title: W.smellTitle, line: W.smellAsk },
  { words: ['queda gas', 'cuanto gas'], with: 'weigh' },
  { words: ['cambiar gas', 'cambiar cilindro', 'cambiar tambo', 'cambiar chimbo'], with: 'change' },
  { words: ['gas', 'cilindro', 'tambo', 'chimbo', 'regulador'], with: 'gas' },
  { words: ['inodoro', 'sanitario', 'escusado', 'retrete', 'sapito', 'flotador', 'tanque bano', 'jalar palanca'], with: 'toilet' },
  { words: ['gote*', 'grifo*', 'chorro', 'empaque*', 'llave'], with: 'tap' },
];
/** The machine somebody speaks of. `says` tells whether a word was said; of two words, both have to be. */
export const machineOf = (says: (word: string) => boolean) => SAID.find(({ words }) => words.some((phrase) => phrase.split(' ').every(says)));

/** The troubles a piece has to do with: a guide that looks at it, or mends it. */
export const troublesOf = (thing: Thing, part: string): readonly { say: string; to: GuideId | PageId }[] =>
  TROUBLES[thing].filter(({ to }) => isGuide(to) && (GUIDES[to].shows?.part === part || Object.hasOwn(GUIDES[to].shows?.glow ?? {}, part)));
export const partsOf = (thing: Thing): readonly string[] => Object.keys(PARTS[thing]);

/** How it is said out loud. */
export const aloud = ({ say, more }: Pick<Step, 'say' | 'more'>): string => [say, more].filter(Boolean).join('. ').replaceAll('..', '.').replaceAll('?.', '?');

/* Water that is lost. */
/** A drop is taken as a quarter of a millilitre: 4,000 to the litre (docs/hogar/INSIDE.md). */
const DROPS_IN_LITRE = 4000;
const MINUTES_IN_DAY = 1440;
const MS_IN_MINUTE = 60_000;
export const BUCKET_LITRES = 19;
/** How many drops have to be counted before anything is said, and how many of the last ones count. */
export const ENOUGH = 5;
const LAST = 9;
/** After this long without one, somebody stopped counting. */
export const FORGOTTEN_MS = 20_000;

/** Drops a minute, from the moments they fell; the middle one of the last waits, so one missed drop changes nothing. */
export function rateOf(falls: readonly number[]): number | null {
  if (falls.length < ENOUGH) return null;
  const last = falls.slice(-LAST);
  const waits = last.slice(1).map((at, i) => at - last[i]!).sort((a, b) => a - b);
  return Math.max(1, Math.round(MS_IN_MINUTE / waits[Math.floor(waits.length / 2)]!));
}
export const litresADay = (perMinute: number): number => (perMinute * MINUTES_IN_DAY) / DROPS_IN_LITRE;

/** A number as it is said: 14.4 is "14", 4.32 is "4.3", 5256 is "5,260". */
export function roughly(value: number): string {
  if (value < 10) return value.toLocaleString('es-NI', { maximumFractionDigits: 1 });
  const step = value < 100 ? 1 : 10;
  return (Math.round(value / step) * step).toLocaleString('es-NI');
}

/* Gas that is in a cylinder. */
export type Unit = 'lb' | 'kg';
export const SIZES = [10, 20, 25, 35, 100] as const;
const LB_IN_KG = 2.20462;
/** What Panama's consumer office lets a 25 lb cylinder lack: 150 grams. */
const ALLOWED_LB = 0.33;
/** Less than this, and it may well be the scale of a shop or a house. */
const DOUBT_LB = 1;

export type Weighed = { gas: number; part: number; missing: number; verdict: 'odd' | 'whole' | 'almost' | 'short' };
/** What is left when the empty cylinder is taken away. Everything comes back in pounds, as it is sold. */
export function weigh({ total, tare, size, unit }: { total: number; tare: number; size: number; unit: Unit }): Weighed | null {
  if (!total || !tare) return null;
  const gas = (total - tare) * (unit === 'kg' ? LB_IN_KG : 1);
  const missing = Math.max(0, size - gas);
  const odd = gas < -DOUBT_LB || gas > size * 1.12;
  const verdict = missing <= ALLOWED_LB ? 'whole' : missing <= DOUBT_LB ? 'almost' : 'short';
  return { gas: Math.max(0, gas), part: Math.max(0, Math.min(1, gas / size)), missing, verdict: odd ? 'odd' : verdict };
}
/** How many days it will last, going on as until now. */
export function daysLeft({ gas, size, days }: { gas: number; size: number; days: number }): number | null {
  const used = size - gas;
  return used < DOUBT_LB || days < 1 ? null : Math.round((gas / used) * days);
}

/* The names around a machine that was taken apart. */
export type Label = { part: string; side: 'left' | 'right'; /** Where the piece is, and how high its name goes, in points. */ x: number; y: number; at: number };
const ROW = 31;
const EDGE = 16;
/** Names to both sides, in the order the pieces are in, and never one over another. */
export function labelsFor(spots: readonly Spot[], width: number, height: number): Label[] {
  const middle = [...spots].map(({ x }) => x).sort((a, b) => a - b)[Math.floor(spots.length / 2)] ?? 0.5;
  // A side only takes half of them: the ones nearest the middle go where there is room.
  const byX = [...spots].sort((a, b) => a.x - b.x || a.y - b.y);
  const half = Math.ceil(byX.length / 2);
  const left = new Set(byX.filter(({ x }, i) => (i < half ? x <= middle : false)).map(({ part }) => part));
  return (['left', 'right'] as const).flatMap((side) => {
    const own = spots.filter(({ part }) => left.has(part) === (side === 'left')).sort((a, b) => a.y - b.y);
    const down = own.reduce<number[]>((rows, { y }) => [...rows, Math.max(y * height, (rows.at(-1) ?? -ROW) + ROW, EDGE)], []);
    // What went past the floor is pushed back up, the last first.
    const fits = down.reduceRight<number[]>((rows, y) => [Math.min(y, (rows[0] ?? height - EDGE + ROW) - ROW), ...rows], []);
    return own.map(({ part, x, y }, i) => ({ part, side, x: x * width, y: y * height, at: fits[i]! }));
  });
}
export const nameOf = (thing: Thing, part: string): string => PARTS[thing][part]?.name ?? '';
/** Without its article, for where there is little room: "El sapito" is "sapito". */
export const shortName = (thing: Thing, part: string): string => { const [, ...rest] = nameOf(thing, part).split(' '); return rest.join(' '); };
/** What is wrong, in the words it was chosen with, and what was tried, as one message. */
export function helpWords(thing: Thing, path: readonly Place[]): string {
  const first = path[0]!.guide;
  const said = TROUBLES[thing].find(({ to }) => to === first)?.say ?? GUIDES[first].title;
  return W.words(W.named[thing], said, tried(path).flatMap((guide) => guide.tried ?? []).join(' y '));
}
