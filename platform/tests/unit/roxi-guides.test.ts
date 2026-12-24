import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ROXI_PAGES } from '@/ui/roxi/tools';
import { guidesContent } from '@/i18n/guides';
import { factsOf, guideForRoxi, guideIndex } from '@/server/domains/roxi/guides/answer';
import { answerSum } from '@/server/domains/roxi/guides/sum-answer';
import { SUMS } from '@/server/domains/roxi/guides/sum-kinds';
import { CONSUMER_LINES, EMERGENCY, PAPER_COUNTRIES, PAPER_FACTS } from '@/server/domains/roxi/guides/facts';
import { findGuides, guide, GUIDE_GROUPS, GUIDE_IDS, guidesOf, HINT } from '@/server/domains/roxi/guides/library';
import { leavingPay, PAY_COUNTRIES, vacationDays, yearEndPay, type Job } from '@/server/domains/roxi/guides/pay';
import { cheaper, loan, power, pricing, saving, sayable, split } from '@/server/domains/roxi/guides/sums';
import { ASKED, ASKED_LAST, ASKED_LATER, NOT_A_GUIDE, type Asked } from '../fixtures/roxi-everyday';

const d = (day: string) => new Date(`${day}T00:00:00Z`);
const app = (path: string) => readFileSync(resolve(__dirname, '../../../app-next', path), 'utf8');
const TODAY = d('2026-12-24');

describe('the shelf', () => {
  it('has every guide in both languages, with something to do and nothing left empty', () => {
    expect(GUIDE_IDS.length).toBeGreaterThanOrEqual(60);
    for (const locale of ['es', 'en'] as const) {
      const words = guidesContent(locale);
      expect(Object.keys(words.guides).sort()).toEqual([...GUIDE_IDS].sort());
      for (const id of GUIDE_IDS) {
        const { title, line, say, steps } = words.guides[id];
        for (const text of [title, line, say, ...steps]) expect(text.trim(), id).not.toBe('');
        expect(steps.length, id).toBeGreaterThanOrEqual(3);
        expect(title.length, id).toBeLessThanOrEqual(46);
      }
    }
    expect(GUIDE_GROUPS.flatMap(guidesOf).sort()).toEqual([...GUIDE_IDS].sort());
  });

  it('only sends to pages Roxi can open, and only to sums that exist', () => {
    const pages = new Set(Object.values(ROXI_PAGES));
    for (const id of GUIDE_IDS) {
      const { open, sum } = guide(id);
      if (open) expect(pages, `${id} → ${open}`).toContain(open);
      if (sum) expect(SUMS).toContain(sum);
    }
  });

  it('says you as the website does, and leaves prices to the facts', () => {
    const spanish = readFileSync(resolve(__dirname, '../../src/i18n/guides/es.ts'), 'utf8');
    // The website says "tú" and the app says "vos". Matches "querés"; rejects "quieres". Tester: https://regex101.com/?flavor=javascript&flags=i&regex=%5Cb%28quer%C3%A9s%7Cpod%C3%A9s%7Cten%C3%A9s%7Cdec%C3%AD%7Chac%C3%A9%7Cescrib%C3%AD%7Cmir%C3%A1%29%5Cb
    expect(spanish).not.toMatch(/(^|[^\p{L}])(querés|podés|tenés|decí|hacé|escribí|mirá)(?!\p{L})/iu);
    expect(spanish).not.toMatch(/C\$|US\$|₡|B\/\./);
  });
});

describe('being understood', () => {
  const share = (list: readonly Asked[], least?: number) => list.filter(([said, ...want]) => findGuides(said, 3, least).some(({ id }) => want.includes(id))).length / list.length;
  it('opens the right guide for what people have already been heard to ask', () => {
    expect(share(ASKED)).toBeGreaterThanOrEqual(0.98);
    expect(share(ASKED_LATER)).toBeGreaterThanOrEqual(0.98);
  });
  it('and for about half of what nobody prepared for: Roxi chooses by meaning, this is for the search box', () => {
    expect(share(ASKED_LAST, HINT)).toBeGreaterThanOrEqual(0.5);
  });
  it('opens nothing for a greeting', () => {
    for (const said of NOT_A_GUIDE) expect(findGuides(said), said).toEqual([]);
  });
  it('hears people as the app does', () => {
    const ours = readFileSync(resolve(__dirname, '../../src/server/domains/roxi/guides/listen.ts'), 'utf8');
    const block = (text: string) => text.slice(text.indexOf('/** Accents, once'), text.indexOf('/** Marks the words that are among these'));
    expect(block(ours).length).toBeGreaterThan(2_000);
    expect(block(ours)).toBe(block(app('src/ask/listen.ts')));
  });
});

describe('what the law gives', () => {
  const job = (country: Job['country'], monthly: number, start: string): Job => ({ country, monthly, start: d(start) });
  const of = (lines: ReturnType<typeof yearEndPay>, key: string) => lines.find((line) => line.key === key);

  it('gives a whole aguinaldo after a year, and the part of it before', () => {
    expect(of(yearEndPay(job('ni', 12_000, '2020-01-01'), TODAY), 'aguinaldo')).toMatchObject({ amount: 12_000, due: '2026-12-10' });
    // Half the year from 1 December 2025 to 30 November 2026.
    expect(of(yearEndPay(job('ni', 12_000, '2026-06-01'), TODAY), 'aguinaldo')!.amount).toBeCloseTo((12_000 * 183) / 365, 0);
    // Hired after the year closed: nothing of it yet.
    expect(yearEndPay(job('cr', 400_000, '2026-12-05'), TODAY)).toEqual([]);
  });

  it('counts El Salvador by years worked, and its new fortnight as the ministry does', () => {
    const daily = 600 / 30;
    expect(of(yearEndPay(job('sv', 600, '2025-01-01'), TODAY), 'aguinaldo')!.amount).toBeCloseTo(daily * 15);
    expect(of(yearEndPay(job('sv', 600, '2021-01-01'), TODAY), 'aguinaldo')!.amount).toBeCloseTo(daily * 19);
    expect(of(yearEndPay(job('sv', 600, '2010-01-01'), TODAY), 'aguinaldo')!.amount).toBeCloseTo(daily * 21);
    // 180 days in the company with $600 are $147.95 (Instructivo 01/2026, as published).
    expect(of(yearEndPay(job('sv', 600, '2026-07-30'), TODAY), 'quincena25')!.amount).toBeCloseTo(147.95, 1);
    expect(of(yearEndPay(job('sv', 1_600, '2020-01-01'), TODAY), 'quincena25')).toBeUndefined();
  });

  it('shows the payment that people mean today, first, and never adds July to December', () => {
    const honduras = yearEndPay(job('hn', 12_000, '2020-01-01'), TODAY);
    expect(honduras.map(({ key, due }) => [key, due])).toEqual([['aguinaldo', '2026-12-31'], ['fourteenth', '2027-06-30']]);
    expect(yearEndPay(job('gt', 4_000, '2020-01-01'), d('2026-07-20'))[0]).toMatchObject({ key: 'bono14', due: '2026-07-15' });
    // Still last December's in January, and the next one in the middle of the year.
    expect(of(yearEndPay(job('ni', 9_000, '2020-01-01'), d('2027-01-15')), 'aguinaldo')).toMatchObject({ due: '2026-12-10', notes: ['late_day'] });
    expect(of(yearEndPay(job('ni', 9_000, '2020-01-01'), d('2027-05-15')), 'aguinaldo')).toMatchObject({ due: '2027-12-10', notes: ['late_day', 'if_you_stay'] });
    expect(yearEndPay(job('sv', 600, '2020-01-01'), d('2027-01-20'))[0]!.key).toBe('quincena25');
    expect(of(yearEndPay(job('pa', 900, '2020-01-01'), TODAY), 'decimo')!.due).toBe('2026-12-15');
    expect(answerSum('year_end_pay', { country: 'gt', monthly: '4000', start: '2020-01-01' }, 'es', TODAY)!.headline).toBe('Aguinaldo: Q\u00a04,000');
  });

  it('pays Panama in thirds and Mexico fifteen days', () => {
    expect(of(yearEndPay(job('pa', 900, '2020-01-01'), d('2026-12-10')), 'decimo')).toMatchObject({ due: '2026-12-15' });
    expect(of(yearEndPay(job('pa', 900, '2020-01-01'), d('2026-12-10')), 'decimo')!.amount).toBeCloseTo(300, 0);
    expect(of(yearEndPay(job('mx', 12_000, '2020-01-01'), TODAY), 'aguinaldo')!.amount).toBeCloseTo(6_000);
  });

  const leave = (country: Job['country'], monthly: number, start: string, end: string, more: Partial<Parameters<typeof leavingPay>[0]> = {}) => leavingPay({ ...job(country, monthly, start), end: d(end), ending: 'fired', ...more });

  it('works out Nicaragua’s article 45: a month a year, then twenty days, five months at most', () => {
    expect(of(leave('ni', 9_000, '2024-01-01', '2025-12-31'), 'severance')!.amount).toBeCloseTo(18_000, -2);
    expect(of(leave('ni', 9_000, '2022-01-01', '2025-12-31'), 'severance')!.amount).toBeCloseTo(9_000 * (3 + 20 / 30), -2);
    expect(of(leave('ni', 9_000, '2000-01-01', '2025-12-31'), 'severance')!.amount).toBe(45_000);
    expect(of(leave('ni', 9_000, '2025-10-01', '2025-12-31'), 'severance')!.amount).toBe(9_000);
    // Resigning keeps it, and a proven fault does not.
    expect(of(leave('ni', 9_000, '2024-01-01', '2025-12-31', { ending: 'resigned' }), 'resignation')!.amount).toBeCloseTo(18_000, -2);
    expect(of(leave('ni', 9_000, '2024-01-01', '2025-12-31', { ending: 'fault' }), 'severance')).toBeUndefined();
  });

  it('works out the others by their own articles', () => {
    expect(of(leave('sv', 600, '2021-01-01', '2025-12-31'), 'severance')!.amount).toBeCloseTo(3_000, -1);
    expect(of(leave('sv', 600, '2025-12-01', '2025-12-31'), 'severance')!.amount).toBe(300);
    expect(of(leave('sv', 600, '2021-01-01', '2025-12-31', { ending: 'resigned' }), 'resignation')!.amount).toBeCloseTo(1_500, -1);
    expect(of(leave('sv', 600, '2025-01-01', '2025-12-31', { ending: 'resigned' }), 'resignation')).toBeUndefined();
    expect(of(leave('gt', 4_000, '2024-01-01', '2025-12-31'), 'severance')!.amount).toBeCloseTo(((4_000 * 14) / 12) * 2, -2);
    expect(of(leave('hn', 12_000, '2023-01-01', '2025-12-31'), 'severance')!.amount).toBeCloseTo(((12_000 * 14) / 12) * 3, -2);
    const costaRica = of(leave('cr', 450_000, '2023-01-01', '2025-12-31'), 'severance')!;
    expect([costaRica.amount, costaRica.high]).toEqual([expect.closeTo(15_000 * 60, 0), expect.closeTo(15_000 * 61.5, 0)]);
    expect(of(leave('pa', 1_040, '2021-01-01', '2025-12-31'), 'severance')!.amount).toBeCloseTo(240 * 3.4 * 5, -1);
    const mexico = leave('mx', 12_000, '2020-02-01', '2026-11-15');
    expect(of(mexico, 'severance')!.amount).toBe(36_000);
    // Six years and nine months are 81.5 days (LFT 162), here on the plain wage.
    expect(of(mexico, 'seniority')!.amount).toBeCloseTo(81.5 * 400, -2);
  });

  it('pays the vacation that was not taken', () => {
    expect(of(leave('sv', 600, '2024-01-01', '2025-12-31', { vacationLeft: 15 }), 'vacation_extra')!.amount).toBeCloseTo(390);
    expect(vacationDays('hn', 4).days).toBe(20);
    expect([1, 2, 5, 6, 11].map((years) => vacationDays('mx', years).days)).toEqual([12, 14, 20, 22, 24]);
  });

  it('never gives a negative or an endless amount', () => {
    for (const country of PAY_COUNTRIES) {
      for (const [start, end] of [['2026-12-24', '2026-12-24'], ['1980-01-01', '2026-12-24'], ['2024-02-29', '2025-02-28']] as const) {
        for (const ending of ['fired', 'resigned', 'fault'] as const) {
          for (const line of leave(country, 1_000, start, end, { ending })) expect(line.amount > 0 && line.amount < 60_000, `${country} ${line.key} ${line.amount}`).toBe(true);
        }
      }
    }
  });
});

describe('the other sums', () => {
  it('counts a goal, a loan, a price, a bill, a size and a fan', () => {
    expect(saving({ target: 30_000, have: 6_000, from: d('2026-12-24'), by: d('2027-12-24'), every: 'week' })).toMatchObject({ left: 24_000, times: 52, each: 462 });
    expect(saving({ target: 100, have: 0, from: TODAY, by: TODAY, every: 'week' })).toBeNull();
    const cost = loan({ get: 5_000, pay: 300, times: 24, every: 'week' })!;
    expect(cost).toMatchObject({ total: 7_200, extra: 2_200, perHundred: 44 });
    // The rate found makes the payments worth exactly what was lent.
    const weekly = (1 + cost.monthlyRate / 100) ** (7 / 30.4375) - 1;
    expect((300 * (1 - (1 + weekly) ** -24)) / weekly).toBeCloseTo(5_000, 0);
    expect(loan({ get: 1_000, pay: 100, times: 10, every: 'month' })).toMatchObject({ extra: 0, monthlyRate: 0 });
    expect(pricing({ materials: 600, hours: 5, hourly: 40, other: 50, units: 20, gain: 30 })).toMatchObject({ cost: 42.5, price: 60 });
    expect([47.3, 1_238, 19.2, 50].map(sayable)).toEqual([50, 1_250, 20, 50]);
    expect(split({ total: 1_850, people: 7, tip: 10 })).toMatchObject({ each: 291 });
    expect(cheaper({ price: 38, amount: 400 }, { price: 90, amount: 1_000 })).toMatchObject({ better: 'second' });
    expect(power({ watts: 60, hours: 8, rate: 7, days: 30 })!.cost).toBeCloseTo(100.8);
  });

  it('reads numbers as people write them, and refuses what makes no sense', () => {
    expect(answerSum('power', { watts: '1.500', hours: '2', rate: '0.285' }, 'es', TODAY)!.details[0]).toContain('90');
    expect(answerSum('split', { total: '1,850', people: '7' }, 'es', TODAY)!.headline).toContain('265');
    for (const [kind, given] of [
      ['year_end_pay', { country: 'ni', monthly: '12000', start: '2027-01-01' }],
      ['year_end_pay', { country: 'zz', monthly: '12000', start: '2020-01-01' }],
      ['leaving_job', { country: 'ni', monthly: '9000', start: '2025-01-01', end: '2024-01-01' }],
      ['leaving_job', { country: 'ni', monthly: '9000', start: '2026-02-31', end: '2026-12-01' }],
      ['loan', { get: '5000', pay: '100', times: '10' }],
      ['power', { watts: '60', hours: '30', rate: '7' }],
      ['days', { to: 'mañana' }],
    ] as const) expect(answerSum(kind, given, 'es', TODAY), `${kind} ${JSON.stringify(given)}`).toBeNull();
  });
});

describe('facts by country', () => {
  it('gives every price a source, and says when there is none', () => {
    for (const country of PAPER_COUNTRIES) {
      for (const fact of Object.values(PAPER_FACTS[country])) {
        if (fact.prices.length) expect(fact.sources.length).toBeGreaterThan(0);
        for (const source of fact.sources) expect(source).toMatch(/^https:\/\//);
      }
    }
    expect(factsOf('papers_id', 'ni', 'es')[0]!.prices).toContainEqual({ label: 'La primera vez', amount: 'Gratis' });
    expect(factsOf('papers_record', 'pa', 'es')[0]!.note).toContain('No pudimos confirmar');
    expect(factsOf('papers_id', undefined, 'es')).toEqual([]);
  });

  it('has the emergency numbers the app has', () => {
    const theirs = app('src/salud/emergencyNumbers.ts');
    for (const [country, lines] of Object.entries(EMERGENCY)) {
      const from = theirs.indexOf(`code: '${country}'`);
      const entry = theirs.slice(from, theirs.indexOf("code: '", from + 8) > 0 ? theirs.indexOf("code: '", from + 8) : undefined);
      expect(from, country).toBeGreaterThan(0);
      for (const number of Object.values(lines)) expect(entry, `${country} ${number}`).toContain(`'${number}'`);
    }
  });

  it('has a consumer office for the six countries of the isthmus it was read for', () => expect(Object.keys(CONSUMER_LINES).sort()).toEqual(['cr', 'gt', 'hn', 'ni', 'pa', 'sv']));
});

describe('what Roxi is handed', () => {
  it('is short enough to be read in the middle of a conversation', () => {
    for (const id of GUIDE_IDS) expect(JSON.stringify(guideForRoxi(id, 'ni', 'es')).length, id).toBeLessThan(4_200);
    expect(guideIndex('en').length).toBeLessThan(3_200);
  });
  it('says when a country is needed', () => {
    expect(guideForRoxi('papers_passport', undefined, 'es')).toMatchObject({ facts_need_country: true });
    expect(JSON.stringify(guideForRoxi('emergency', 'hn', 'es'))).toContain('911');
  });
});
