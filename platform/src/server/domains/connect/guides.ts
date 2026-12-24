import 'server-only';
import { z } from 'zod';
import { isLocale } from '@/i18n/config';
import { findGuides, guideForRoxi, guideIndex } from '@/server/domains/roxi/guides/answer';
import { GUIDE_IDS, HINT, type GuideId } from '@/server/domains/roxi/guides/library';
import { answerSum } from '@/server/domains/roxi/guides/sum-answer';
import { SUMS } from '@/server/domains/roxi/guides/sum-kinds';
import { CURRENCIES, EVERY, FIELD_KEYS, FIELDS, INTEREST, LETTER_KINDS } from '@/server/domains/roxi/letters/kinds';
import { prepareLetter } from '@/server/domains/roxi/letters/prepare';
import { define, link, ToolRefusal, type Tool } from './define';

/** The countries whose papers, laws or telephones were read (roxi/guides/facts.ts, pay.ts). */
const COUNTRIES = ['ni', 'gt', 'sv', 'hn', 'cr', 'pa', 'mx', 'bz', 'us', 'es'] as const;
const amount = z.union([z.string().max(24), z.number()]).optional();
const spoken = (locale: string) => (isLocale(locale) ? locale : 'es');
const text = (value: string | number | undefined) => (value === undefined ? undefined : String(value));

const CHOSEN = ['items', 'currency', 'every', 'interest'];
const PLAIN_FIELDS = FIELD_KEYS.filter((key) => !CHOSEN.includes(key));
/** What each paper needs, for a model to know what to ask for. */
const PAPERS_ASK = `Papers and what each needs: ${LETTER_KINDS.map((kind) => `${kind}: ${FIELDS[kind].ask.join(', ')}`).join('; ')}.`;

/** Roxi's shelf and her calculators, for the member's own assistant. Nothing here is about a person, and nothing is kept. */
export const GUIDE_TOOLS: readonly Tool[] = [
  define({
    name: 'open_guide',
    title: 'A guide for everyday life in Central America',
    description: `Opens one of Yavaya's guides: what to do step by step, with prices, laws, offices and telephones of the country, each read in an official or named source on the day it says. Use it before answering from memory about papers, wages, rights, borders, complaints, scams or emergencies in Central America. Guides: ${guideIndex('en')}.`,
    scope: 'search',
    input: z.object({ guide: z.enum(GUIDE_IDS as [GuideId, ...GuideId[]]).optional(), need: z.string().trim().min(2).max(300).optional().describe('What the person said, when you are not sure which guide fits.'), country: z.enum(COUNTRIES).optional().describe('Where the person lives or asks about.') }),
    run: async ({ guide, need, country }, { caller }) => {
      const ids = guide ? [guide] : findGuides(need ?? '', 3, HINT).map(({ id }) => id);
      if (ids.length === 0) throw new ToolRefusal('Say which guide, or what the person needs in other words.');
      const { read_it_at: page, page: next, ...opened } = guideForRoxi(ids[0]!, country, spoken(caller.locale));
      return { ...opened, url: link(page), ...(next ? { carry_on_at: link(next) } : {}), ...(ids.length > 1 ? { others: ids.slice(1) } : {}) };
    },
  }),
  define({
    name: 'work_out',
    title: 'Work out a sum',
    description:
      'Exact sums that people act on: never do these in your head. year_end_pay (aguinaldo and its sisters) and leaving_job (severance), by the law of the country: country, monthly, start, and for leaving_job end, ending and vacation. saving: target, have, every, and by or each. loan: get, pay, times, every. price: materials, hours, hourly, other, units, gain. split: total, people, tip. cheaper: price1, amount1, price2, amount2. power: watts, hours, rate, days. days: to. Dates are YYYY-MM-DD.',
    scope: 'search',
    input: z.object({
      kind: z.enum(SUMS),
      country: z.enum(COUNTRIES).optional(), monthly: amount, start: z.string().max(10).optional(), end: z.string().max(10).optional(), ending: z.enum(['fired', 'resigned', 'fault']).optional(), vacation: amount,
      target: amount, have: amount, by: z.string().max(10).optional(), each: amount, every: z.enum(['day', 'week', 'fortnight', 'month']).optional(),
      get: amount, pay: amount, times: amount, materials: amount, hours: amount, hourly: amount, other: amount, units: amount, gain: amount,
      total: amount, people: amount, tip: amount, price1: amount, amount1: amount, price2: amount, amount2: amount, watts: amount, rate: amount, days: amount, to: z.string().max(10).optional(),
    }),
    run: async ({ kind, ...given }, { caller }) => {
      const sum = answerSum(kind, Object.fromEntries(Object.entries(given).map(([key, value]) => [key, text(value)])), spoken(caller.locale));
      if (!sum) throw new ToolRefusal('Something is missing or does not add up for that sum. Ask the person for it.');
      return { ...sum };
    },
  }),
  define({
    name: 'prepare_paper',
    title: 'Write a receipt, an agreement, a quote or a letter',
    description: `Writes one of fourteen everyday papers of Central America, in Spanish or English, and gives its text and a link to the paper already filled in, where the person reads it, signs it with a finger and saves it as a PDF. ${PAPERS_ASK} Dates are YYYY-MM-DD. Never ask for the number of an identity document: it is written by hand. Nothing is sent to anybody, and nothing is kept.`,
    scope: 'search',
    input: z.object({
      kind: z.enum(LETTER_KINDS),
      items: z.array(z.object({ what: z.string().max(160), many: amount, each: amount })).max(20).optional().describe('For a quote: what is charged for, how many, and the price of each.'),
      currency: z.enum(CURRENCIES).optional(), every: z.enum(EVERY).optional(), interest: z.enum(INTEREST).optional(),
      ...Object.fromEntries(PLAIN_FIELDS.map((key) => [key, z.union([z.string().max(900), z.number()]).optional()])),
    }),
    run: async ({ kind, ...given }, { caller }) => ({ ...prepareLetter(kind, given, spoken(caller.locale), link('')) }),
  }),
];
