import { describe, expect, it } from 'vitest';
import { CUT_RULES, CUT_UNITS } from '@/config/cuts';
import { cutsWords } from '@/i18n/cuts';
import { FIRST_JOB, jobAt, lengthOf, readJob, sayLength, type Job } from '@/ui/cuts/link';
import { outOfOne, planCuts, type Piece, type Plan } from '@/ui/cuts/plan';
import { asMessage, sayPlan } from '@/ui/cuts/say';
import { cutsIn } from '@/server/domains/roxi/writing/cuts';
import { talk } from '@/server/domains/roxi/writing/talk';
import { known } from '@/server/domains/roxi/writing/reply-known';

const M = CUT_UNITS.m;
const pieces = (...all: Array<[count: number, metres: number]>): Piece[] => all.map(([count, metres]) => ({ count, length: Math.round(metres * M) }));
/** That nobody buys a bar for nothing: every piece is there, and each bar has room for its pieces and for its cuts. */
function isRight(plan: Plan, bar: number, blade: number, wanted: readonly Piece[]): void {
  const need = new Map<number, number>();
  for (const { length, count } of wanted) need.set(length, (need.get(length) ?? 0) + count);
  for (const { times, pieces: all, left } of plan.cuts) {
    expect(all.reduce((sum, one) => sum + one, 0) + blade * (all.length - 1)).toBeLessThanOrEqual(bar);
    expect(left).toBeGreaterThanOrEqual(0);
    for (const one of all) need.set(one, (need.get(one) ?? 0) - times);
  }
  expect([...need.values()].every((rest) => rest === 0)).toBe(true);
  expect(plan.cuts.reduce((sum, { times }) => sum + times, 0)).toBe(plan.bars);
}

describe('the way to cut it', () => {
  it.each([
    ['8 of 1.20 and 5 of 0.85, out of 6 metres', 6, 30, pieces([8, 1.2], [5, 0.85]), 3],
    ['what fits to the last millimetre when nothing is lost', 6, 0, pieces([16, 0.75]), 2],
    ['the same with a disc, that takes 3 mm each time', 6, 30, pieces([16, 0.75]), 3],
    ['two that only go together one way', 6, 0, pieces([2, 3.5], [2, 2.5]), 2],
    ['one that takes the whole bar', 6, 30, pieces([1, 6]), 1],
    ['where filling the first bar as full as it goes costs one more', 1, 0, pieces([6, 0.36], [6, 0.31], [6, 0.33]), 6],
  ])('%s', (_, bar, blade, wanted, bars) => {
    const plan = planCuts(bar * M, blade, wanted)!;
    isRight(plan, bar * M, blade, wanted);
    expect(plan).toMatchObject({ bars, surely: true });
  });
  it('is right for any job, quick, and the same each time', () => {
    let state = 11;
    const random = () => (state = (state * 16_807) % 2_147_483_647) / 2_147_483_647;
    let proved = 0;
    const started = performance.now();
    for (let i = 0; i < 150; i += 1) {
      const wanted = pieces(...Array.from({ length: 1 + Math.floor(random() * 6) }, (): [number, number] => [1 + Math.floor(random() * 12), Math.round((0.2 + random() * 3.5) * 100) / 100]));
      const plan = planCuts(6 * M, 30, wanted)!;
      isRight(plan, 6 * M, 30, wanted);
      expect(planCuts(6 * M, 30, wanted)).toEqual(plan);
      expect(plan.bars).toBeLessThanOrEqual(plan.apart);
      if (plan.surely) proved += 1;
    }
    expect(proved).toBeGreaterThan(130);
    expect((performance.now() - started) / 300).toBeLessThan(60);
  });
  it('is never worse than a way that somebody found, for small jobs that can be gone through whole', () => {
    // Every way of putting up to eight pieces in bars.
    const fewest = (all: number[], bar: number): number => { let best = all.length; const go = (i: number, bars: number[]): void => { if (bars.length >= best) return; if (i === all.length) { best = bars.length; return; } for (let k = 0; k < bars.length; k += 1) if (bars[k]! + all[i]! <= bar) { bars[k]! += all[i]!; go(i + 1, bars); bars[k]! -= all[i]!; } bars.push(all[i]!); go(i + 1, bars); bars.pop(); }; go(0, []); return best; };
    let state = 3;
    const random = () => (state = (state * 16_807) % 2_147_483_647) / 2_147_483_647;
    for (let i = 0; i < 120; i += 1) {
      const all = Array.from({ length: 2 + Math.floor(random() * 7) }, () => 1 + Math.floor(random() * 9));
      const plan = planCuts(10, 0, all.map((length) => ({ length, count: 1 })))!;
      expect(plan.bars).toBe(fewest(all, 10));
      expect(plan.surely).toBe(true);
    }
  });
  it('says no to a piece longer than the bar, and to nothing', () => {
    expect(planCuts(6 * M, 30, pieces([1, 7]))).toBeNull();
    expect(planCuts(6 * M, 30, [])).toBeNull();
  });
  it('does not take long with the most that it takes', () => {
    const wanted = Array.from({ length: CUT_RULES.lines }, (_, i) => ({ length: 7_000 + i * 1_370, count: Math.floor(CUT_RULES.pieces / CUT_RULES.lines) }));
    const started = performance.now();
    isRight(planCuts(6 * M, 30, wanted)!, 6 * M, 30, wanted);
    expect(performance.now() - started).toBeLessThan(1_500);
  });
  it('counts how many come out of one', () => { expect([outOfOne(6 * M, 30, 4_500), outOfOne(6 * M, 0, 7_500), outOfOne(6 * M, 30, 7 * M)]).toEqual([13, 8, 0]); });
});

describe('lengths, as they are written', () => {
  it.each([['1.20', 'm', 12_000], ['1,2', 'm', 12_000], ['85', 'cm', 8_500], ['3/4', 'in', 191], ['10 1/2', 'in', 2_667], ['20', 'ft', 60_960]] as const)('reads %s %s', (text, unit, length) => { expect(lengthOf(text, unit)).toBe(length); });
  it.each(['', '-1', '1.2.3', 'seis', '1/0', '0', '99999'])('reads no length in "%s"', (text) => { expect(lengthOf(text, 'm')).toBeNaN(); });
  it('says them as a tape does', () => { expect([sayLength(12_000, 'm'), sayLength(8_530, 'm'), sayLength(8_500, 'cm'), sayLength(8_535, 'cm'), sayLength(60_960, 'ft'), sayLength(60_000, 'm')]).toEqual(['1.20', '0.853', '85', '85.4', '20', '6']); });
  it('goes whole in an address, and only numbers come back', () => {
    expect(readJob(jobAt(FIRST_JOB).split('#')[1]!)).toEqual(FIRST_JOB);
    for (const bad of ['', '#', '#que=rod&en=m&de=60000&con=disc&corta=', '#que=x&en=m&de=60000&con=disc&corta=8x12000', '#que=rod&en=toString&de=60000&con=disc&corta=8x1', '#que=rod&en=m&de=-5&con=disc&corta=8x12000', '#que=rod&en=m&de=60000&con=disc&corta=999x1.999x2']) expect(readJob(bad), bad).toBeNull();
  });
});

describe('Roxi hears it', () => {
  const job = (text: string) => { const said = cutsIn(text); return said && said.how !== 'ask' ? said.job : said; };
  it.each([
    'tengo varillas de 6 metros y necesito 8 de 1.20 y 5 de 0.85', 'tengo varillas de 6 m y necesito 8 de 1.20 y 5 de 85', 'necesito cortar varillas de 6 metros: 8 piezas de un metro veinte y cinco de 85 centímetros', 'Necesito 8 pedazos de 1.20m y 5 de 85cm de una varilla de 6 metros',
  ])('%s', (text) => { expect(job(text)).toMatchObject({ thing: 'rod', bar: 60_000, pieces: [{ length: 12_000, count: 8 }, { length: 8_500, count: 5 }] }); });
  it('hears feet, inches and halves', () => {
    expect(job('tengo 3 tablas de 12 pies y necesito 4 de 5 pies y 6 de 2 pies y medio')).toMatchObject({ thing: 'board', unit: 'ft', bar: 36_576, blade: 'saw', pieces: [{ length: 15_240, count: 4 }, { length: 7_620, count: 6 }] });
    expect(job('cuántos tubos de 6 metros necesito para 20 pedazos de metro y medio')).toMatchObject({ thing: 'tube', pieces: [{ length: 15_000, count: 20 }] });
    expect(job('I have 20 foot pipes and I need 8 pieces of 4 feet')).toMatchObject({ unit: 'ft', pieces: [{ length: 12_192, count: 8 }] });
  });
  it('tells how many come out of one', () => { expect(cutsIn('¿cuántos pedazos de 45 cm salen de un tubo de 6 metros?')).toMatchObject({ how: 'one', length: 4_500 }); });
  it('asks for what is missing, and hears the answer', () => {
    expect(cutsIn('cómo corto las varillas sin desperdiciar')).toEqual({ how: 'ask' });
    const about = { locale: 'es' as const, today: new Date('2026-12-27T12:00:00Z'), place: 'web' as const };
    expect(talk(['cómo corto las varillas sin desperdiciar', 'varillas de 6 metros, 8 de 1.20'], about)).toMatchObject({ do: 'cuts', how: 'plan' });
  });
  it.each(['vendo varillas de 6 metros', 'busco tubos de 6 metros', 'necesito un tubo', 'cortes de pelo a 80', 'me cortaron la luz', 'necesito 8 de 1.20', 'el hierro es bueno para la sangre', 'necesito ganar 500 dólares'])('leaves alone "%s"', (text) => { expect(cutsIn(text)).toBeNull(); });
  it('answers with how many to buy and where to cut', () => {
    const about = { locale: 'es' as const, today: new Date('2026-12-27T12:00:00Z'), place: 'web' as const };
    const say = talk(['tengo varillas de 6 metros y necesito 8 de 1.20 y 5 de 85 cm'], about);
    const { lines, links } = known(say, { locale: 'es', now: about.today } as never)!;
    expect(lines[0]).toBe('Compra 3 varillas de 6 m. Con menos no alcanza.');
    expect(lines.join(' ')).toContain('4 × 1.20 + 1 × 0.85 (sobra 0.335 m)');
    expect(readJob(links[0]!.href.split('#')[1]!)).toMatchObject({ bar: 60_000 });
  });
});

describe('its words', () => {
  it('are the same ones in both languages', () => {
    const shape = (value: unknown): unknown => (value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b)).map(([key, one]) => [key, shape(one)])) : typeof value === 'string' ? [...value.matchAll(/\{\w+\}/g)].map(([name]) => name).sort() : typeof value);
    expect(shape(cutsWords('es'))).toEqual(shape(cutsWords('en')));
  });
  it('make a message to send', () => {
    const job: Job = { ...FIRST_JOB, pieces: pieces([4, 1.5]) };
    expect(asMessage(sayPlan({ ...job, blade: 'shears' }, planCuts(job.bar, 0, job.pieces)!, cutsWords('es')))).toBe('*Compra 1 varilla de 6 m*\n• 1 varilla así: 4 × 1.50 (no sobra nada)');
  });
});
