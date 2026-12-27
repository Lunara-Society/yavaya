import type { CutsWords } from '@/i18n/cuts';
import { put } from '@/i18n/greeting';
import { sayLength, type Job } from './link';
import type { Cut, Plan } from './plan';

/** How a way of cutting is said, the same on the page, in WhatsApp and by Roxi (docs/CUTS.md). */
export type SaidBar = { title: string; pieces: string; left: string };
export type SaidPlan = { buy: string; sure: string; apart: string; bars: readonly SaidBar[]; longest: string };

export const withUnit = (length: number, job: Pick<Job, 'unit'>, words: CutsWords): string => `${sayLength(length, job.unit)} ${words.units[job.unit].short}`;
/** Equal pieces together: how many, and how long. */
export function together(pieces: Cut['pieces']): Array<{ length: number; count: number }> {
  const groups: Array<{ length: number; count: number }> = [];
  for (const length of pieces) { const last = groups.at(-1); if (last?.length === length) last.count += 1; else groups.push({ length, count: 1 }); }
  return groups;
}
/** Less than this is no piece, it is dust: a tenth of the smallest thing that a tape shows. */
const NOTHING = 10;

export function sayPlan(job: Job, plan: Plan, words: CutsWords): SaidPlan {
  const [one, many] = words.things[job.thing];
  const length = (value: number) => withUnit(value, job, words);
  return {
    buy: put(words.buy, { n: plan.bars, things: plan.bars === 1 ? one : many, bar: length(job.bar) }),
    sure: plan.surely ? words.surely : words.perhaps,
    apart: plan.apart > plan.bars ? put(words.apart, { n: plan.apart }) : '',
    bars: plan.cuts.map(({ times, pieces, left }) => ({
      title: times === 1 ? put(words.one, { thing: one }) : put(words.several, { n: times, things: many }),
      pieces: together(pieces).map(({ length: each, count }) => `${count} × ${sayLength(each, job.unit)}`).join(' + '),
      left: left < NOTHING ? words.nothingLeft : put(words.left, { left: length(left) }),
    })),
    longest: plan.longestLeft < NOTHING ? '' : put(words.longest, { left: length(plan.longestLeft) }),
  };
}
export const asMessage = (said: SaidPlan): string => [`*${said.buy}*`, ...said.bars.map(({ title, pieces, left }) => `• ${title}: ${pieces} (${left})`), said.longest].filter(Boolean).join('\n');
