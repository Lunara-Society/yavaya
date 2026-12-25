import type { Locale } from '@/i18n/config';
import { sumWords } from '@/i18n/guides/sums';
import { formatLocalPrice, intlLocale } from '@/ui/mercadito/format';
import { parseAmount } from '../amount';
import { ENDINGS, isPayCountry, LABOUR_OFFICES, leavingPay, PAY_CURRENCY, yearEndPay, type Ending, type Office, type PayLine } from './pay';
import type { SumKind } from './sum-kinds';
import { cheaper, daysTo, loan, power, pricing, saving, split } from './sums';

/**
 * A sum, from what somebody typed to what they read. It runs in two places
 * and says the same in both: in the browser, where what a person writes about
 * their wage stays (src/ui/roxi/calculator.tsx), and on the server, for Roxi.
 * So it reads no secret, no record and no clock of its own.
 */
export type Given = Record<string, string | undefined>;
export type SumLine = { label: string; amount: string; /** Of the longest one. */ share: number; law?: string; due?: string; notes: string[] };
/** Two amounts side by side, for whoever sees better than they read. `share`: of the longest one. */
export type Bar = { label: string; amount: string; share: number; gold: boolean };
export type SumAnswer = { kind: SumKind; headline: string; details: string[]; lines: SumLine[]; bars?: Bar[]; estimate?: string; office?: Office };

const EVERY = ['day', 'week', 'fortnight', 'month'] as const;
type Every = (typeof EVERY)[number];
const isEvery = (value: unknown): value is Every => (EVERY as readonly unknown[]).includes(value);

/** Any digit at all. Matches "C$ 300"; rejects "nada". Tester: https://regex101.com/?flavor=javascript&regex=%5Cd */
const SOME_DIGIT = /\d/;
/** Under one, three digits after the point are not thousands. Matches "0.285" and "0,5"; rejects "1.800". Tester: https://regex101.com/?flavor=javascript&regex=%5E0%5B.%2C%5D%5Cd%2B%24 */
const SMALL = /^0[.,]\d+$/;
/** A number as people type it, or null when there is none. Zero is an answer. */
function number(value: string | undefined, max = 1e12): number | null {
  if (value === undefined || !SOME_DIGIT.test(value)) return null;
  const read = SMALL.test(value.trim()) ? Number(value.trim().replace(',', '.')) : parseAmount(value);
  return Number.isFinite(read) && read >= 0 && read <= max ? read : null;
}

/** A day as "2026-03-15", which is what a date field sends. Matches "2026-03-15"; rejects "15/03/2026". Tester: https://regex101.com/?flavor=javascript&regex=%5E%5Cd%7B4%7D-%5Cd%7B2%7D-%5Cd%7B2%7D%24 */
const DAY = /^\d{4}-\d{2}-\d{2}$/;
function day(value: string | undefined): Date | null {
  if (!value || !DAY.test(value)) return null;
  const date = new Date(`${value}T00:00:00Z`);
  // "2026-02-31" rolls over to March, and nobody was born or hired that day.
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value ? null : date;
}

/** What is not a digit. Matches "-" in "2222-2115"; rejects "2". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%5CD */
const NOT_DIGITS = /\D/g;
/** A telephone as a phone dials it. */
export const dial = (phone: string): string => `tel:${phone.replace(NOT_DIGITS, '')}`;
export const longDay = (value: string | Date, locale: Locale): string => new Intl.DateTimeFormat(intlLocale(locale), { dateStyle: 'long', timeZone: 'UTC' }).format(typeof value === 'string' ? new Date(`${value}T00:00:00Z`) : value);
const CENTS_MATTER_BELOW = 1_000;
const money = (amount: number, currency: string | undefined, locale: Locale): string =>
  // An estimate of thousands is not known to the cent, and must not look as if it were.
  currency ? formatLocalPrice(amount >= CENTS_MATTER_BELOW ? Math.round(amount) * 100 : Math.round(amount * 100), currency, locale) : new Intl.NumberFormat(intlLocale(locale), { maximumFractionDigits: 2 }).format(amount);
const rounded = (value: number, locale: Locale, digits = 1): string => new Intl.NumberFormat(intlLocale(locale), { maximumFractionDigits: digits }).format(value);

function payLines(lines: PayLine[], currency: string, locale: Locale): SumLine[] {
  const words = sumWords(locale);
  const most = Math.max(...lines.map((line) => line.high ?? line.amount));
  return lines.map((line) => ({
    label: words.pay[line.key],
    share: (line.high ?? line.amount) / most,
    amount: line.high ? `${money(line.amount, currency, locale)} – ${money(line.high, currency, locale)}` : money(line.amount, currency, locale),
    law: line.law,
    ...(line.due ? { due: words.ui.before(longDay(line.due, locale)) } : {}),
    notes: (line.notes ?? []).map((note) => words.payNotes[note]),
  }));
}
const range = (lines: PayLine[], currency: string, locale: Locale): string => {
  const low = lines.reduce((sum, line) => sum + line.amount, 0);
  const high = lines.reduce((sum, line) => sum + (line.high ?? line.amount), 0);
  const { ui } = sumWords(locale);
  return high > low ? `${ui.total}: ${ui.between} ${money(low, currency, locale)} ${ui.and} ${money(high, currency, locale)}` : `${ui.total}: ${money(low, currency, locale)}`;
};

const side = (first: [label: string, value: number], second: [label: string, value: number], write: (value: number) => string): Bar[] => {
  const most = Math.max(first[1], second[1]);
  return [first, second].map(([label, value], index) => ({ label, amount: write(value), share: most > 0 ? value / most : 0, gold: index === 1 }));
};

/** Works one out, or null when something is missing or makes no sense. */
export function answerSum(kind: SumKind, given: Given, locale: Locale, now = new Date()): SumAnswer | null {
  const words = sumWords(locale);
  const say = words.answers;
  const plain = (value: number) => money(value, undefined, locale);
  switch (kind) {
    case 'year_end_pay':
    case 'leaving_job': {
      const [monthly, start] = [number(given.monthly, 1e9), day(given.start)];
      if (!isPayCountry(given.country) || !monthly || !start || start > now) return null;
      const currency = PAY_CURRENCY[given.country];
      const job = { country: given.country, monthly, start };
      let lines: PayLine[];
      if (kind === 'year_end_pay') lines = yearEndPay(job, now);
      else {
        const end = day(given.end);
        const ending = (ENDINGS as readonly unknown[]).includes(given.ending) ? (given.ending as Ending) : 'fired';
        // Somebody can work out a day that is still to come, up to a year ahead.
        if (!end || end < start || end.getTime() > now.getTime() + 366 * 86_400_000) return null;
        lines = leavingPay({ ...job, end, ending, vacationLeft: number(given.vacation, 400) ?? 0 });
      }
      if (lines.length === 0) return null;
      const said = payLines(lines, currency, locale);
      // Payments of different months are not added up: the closest one is the answer.
      return { kind, headline: kind === 'year_end_pay' ? `${said[0]!.label}: ${said[0]!.amount}` : range(lines, currency, locale), details: [], lines: said, estimate: words.ui.estimate, office: LABOUR_OFFICES[given.country] };
    }
    case 'saving': {
      const [target, have, each] = [number(given.target), number(given.have) ?? 0, number(given.each)];
      const every = isEvery(given.every) ? given.every : 'week';
      const by = day(given.by);
      if (!target || (!by && !each)) return null;
      const plan = saving({ target, have, from: now, every, ...(by ? { by } : { each: each! }) });
      return plan && { kind, headline: say.saving(plain(plan.each), words.every[every], longDay(plan.by, locale)), details: [say.left(plain(plan.left), plan.times)], lines: [], bars: side([words.bars.have, have], [words.bars.goal, target], plain) };
    }
    case 'loan': {
      const [get, pay, times] = [number(given.get), number(given.pay), number(given.times, 1_000)];
      const every = isEvery(given.every) ? given.every : 'month';
      if (!get || !pay || !times) return null;
      const cost = loan({ get, pay, times: Math.round(times), every });
      return cost && { kind, headline: say.loan(plain(Math.round(cost.perHundred * 10) / 10)), details: [say.loanTotal(plain(cost.total), plain(cost.extra)), say.loanRate(rounded(cost.monthlyRate, locale), rounded(cost.yearlyRate, locale, 0))], lines: [], bars: side([words.bars.get, get], [words.bars.back, cost.total], plain) };
    }
    case 'price': {
      const materials = number(given.materials);
      if (materials === null) return null;
      const price = pricing({ materials, hours: number(given.hours, 10_000) ?? 0, hourly: number(given.hourly) ?? 0, other: number(given.other) ?? 0, units: number(given.units, 1e6) ?? 1, gain: number(given.gain, 1_000) ?? 0 });
      return price && { kind, headline: say.price(plain(price.price)), details: [say.priceWhy(plain(Math.round(price.cost * 100) / 100), plain(Math.round(price.gain * 100) / 100))], lines: [], bars: side([words.bars.cost, Math.round(price.cost * 100) / 100], [words.bars.price, price.price], plain) };
    }
    case 'split': {
      const [total, people] = [number(given.total), number(given.people, 10_000)];
      if (!total || !people) return null;
      const tip = number(given.tip, 100) ?? 0;
      const parts = split({ total, people: Math.max(1, Math.round(people)), tip });
      return parts && { kind, headline: say.split(plain(parts.each)), details: [(tip ? say.splitWhy : say.splitNoTip)(plain(parts.total), plain(Math.round(parts.over * 100) / 100))], lines: [] };
    }
    case 'cheaper': {
      const [price1, amount1, price2, amount2] = [number(given.price1), number(given.amount1), number(given.price2), number(given.amount2)];
      if (!price1 || !amount1 || !price2 || !amount2) return null;
      const which = cheaper({ price: price1, amount: amount1 }, { price: price2, amount: amount2 });
      return which && { kind, headline: say.cheaper[which.better], details: which.better === 'same' ? [] : [say.cheaperWhy(rounded(which.saves, locale))], lines: [], bars: side([words.bars.first, which.first], [words.bars.second, which.second], (value) => rounded(value, locale, value < 1 ? 3 : 2)).map((bar, index) => ({ ...bar, gold: which.better === (index === 0 ? 'first' : 'second') })) };
    }
    case 'power': {
      const [watts, hours, rate] = [number(given.watts, 1e6), number(given.hours, 24), number(given.rate, 1e5)];
      if (!watts || !hours || !rate) return null;
      const use = power({ watts, hours, rate, days: number(given.days, 31) || 30 });
      return use && { kind, headline: say.power(plain(Math.round(use.cost * 100) / 100)), details: [say.powerWhy(rounded(use.kwh, locale))], lines: [] };
    }
    case 'days': {
      const to = day(given.to);
      return to && { kind, headline: say.days(daysTo(now, to)), details: [longDay(to, locale)], lines: [] };
    }
  }
}
