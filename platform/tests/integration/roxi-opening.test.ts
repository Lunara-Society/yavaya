import { randomUUID } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { createTranslator } from '@/i18n';
import { db } from '@/server/db/client';
import { chooseOpening, roxiStatusFor, sayOpening, seasonFor, type OpeningFacts } from '@/server/domains/roxi/opening';
import type { ItemView } from '@/server/domains/roxi/items';
import { isGuide } from '@/server/domains/roxi/guides/library';

vi.mock('@/server/auth/context', async (original) => ({ ...(await original<object>()), currentSession: vi.fn(async () => null) }));
const { GET: openGuide } = await import('@/app/api/roxi/guides/route');
const { POST: workOut } = await import('@/app/api/roxi/sums/route');
const { POST: preparePaper } = await import('@/app/api/roxi/letters/route');
const { GET: priceCheck } = await import('@/app/api/roxi/price/route');

const NOON = new Date('2026-03-10T18:00:00Z');
const item = (more: Partial<ItemView>): ItemView => ({ id: randomUUID(), kind: 'fact', title: 'x', done: false, private: false, dueAt: null, repeat: 'none', day: null, createdAt: NOON, sealedUntil: null, ...more }) as ItemView;
const facts = (more: Partial<OpeningFacts> = {}): OpeningFacts => ({ items: [], today: '2026-03-10', timeZone: 'America/Managua', country: 'ni', isNew: false, locale: 'es', now: NOON, ...more });

describe('the first seconds', () => {
  it('begins with what is theirs today, before anything of ours', () => {
    const goal = item({ kind: 'goal', title: 'Comprar una moto' });
    const task = item({ kind: 'task', title: 'Llamar al mecánico', day: '2026-03-10' });
    const reminder = item({ kind: 'reminder', title: 'Pagar la luz', dueAt: new Date('2026-03-10T21:00:00Z') });
    expect(chooseOpening(facts({ items: [goal, task, reminder] })).why).toContain('15:00: "Pagar la luz"');
    expect(chooseOpening(facts({ items: [goal, task] })).why).toContain('Llamar al mecánico');
    expect(chooseOpening(facts({ items: [goal] })).why).toContain('Comprar una moto');
    const mission = item({ kind: 'mission', title: 'La mudanza', steps: [{ text: 'Cajas', done: true }, { text: 'Avisar de la luz', done: false }] } as Partial<ItemView>);
    expect(chooseOpening(facts({ items: [mission] })).why).toContain('Avisar de la luz');
  });

  it('never brings up a private thing, one that is done, or a reminder that has passed', () => {
    const items = [item({ kind: 'goal', title: 'secreto', private: true }), item({ kind: 'task', title: 'hecha', day: '2026-03-10', done: true }), item({ kind: 'reminder', title: 'pasada', dueAt: new Date('2026-03-10T12:00:00Z') })];
    expect(chooseOpening(facts({ items })).why).toBe('Nothing of theirs is waiting today.');
  });

  it('knows when each country is paid', () => {
    expect(seasonFor('ni', '2026-12-05')?.guide).toBe('year_end_pay');
    expect(seasonFor('sv', '2027-01-20')?.why).toContain('Quincena 25');
    expect(seasonFor('hn', '2026-07-01')?.guide).toBe('year_end_pay');
    expect(seasonFor('pa', '2026-12-20')).toBeUndefined();
    expect(seasonFor('cr', '2026-10-01')?.guide).toBe('storm');
    expect(seasonFor(undefined, '2026-12-05')).toBeUndefined();
  });

  it('has a different small thing for each day, and it is always a guide', () => {
    const days = Array.from({ length: 12 }, (_, i) => chooseOpening(facts({ today: `2026-03-${String(10 + i)}` })).guide);
    expect(new Set(days).size).toBe(12);
    for (const id of days) expect(isGuide(id)).toBe(true);
    expect(chooseOpening(facts({ isNew: true }))).toMatchObject({ why: 'They are new here.', guide: 'sell' });
  });

  it('tells her never to answer with a list, in few words', () => {
    const said = sayOpening(chooseOpening(facts()), 'es');
    expect(said).toContain('Never list what you can do');
    expect(said.length).toBeLessThan(700);
  });

  it('never keeps a conversation from starting', async () => {
    const t = createTranslator('es');
    const broken = { select: () => { throw new Error('no database'); } } as never;
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(await roxiStatusFor(broken, randomUUID(), t, 'es')).not.toContain('How to begin');
    quiet.mockRestore();
    // Somebody we know nothing about still gets something to begin with.
    expect(await roxiStatusFor(db(), randomUUID(), t, 'es')).toContain('How to begin');
  });
});

describe('what Roxi asks our server', () => {
  const ask = async (query: string) => (await openGuide(new Request(`https://yavaya.lat/api/roxi/guides?${query}`))).json();
  it('opens the guide she chose, in her language and with the country’s prices', async () => {
    const passport = await ask('guide=papers_passport&country=ni&language=es');
    expect(passport).toMatchObject({ ok: true, guide: 'papers_passport', read_it_at: '/roxi/guias/papers_passport' });
    expect(passport.facts[0].prices).toContain('Adultos: US$21.56');
    expect((await ask('guide=papers_passport&country=ni&language=en')).title).toBe('My passport');
  });
  it('understands words when she sends words, and says when nothing fits', async () => {
    expect(await ask(`need=${encodeURIComponent('se me perdió el perro')}`)).toMatchObject({ ok: true, guide: 'lost_pet' });
    expect(await ask('guide=nonsense')).toMatchObject({ ok: false, error: 'no_guide_fits' });
    expect(await ask('')).toMatchObject({ ok: false });
  });

  const sum = async (body: unknown) => {
    const answer = await workOut(new Request('https://yavaya.lat/api/roxi/sums', { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body) }));
    return { status: answer.status, cache: answer.headers.get('cache-control'), body: await answer.json() };
  };
  it('works out a sum and keeps nothing', async () => {
    const { status, cache, body } = await sum({ kind: 'leaving_job', language: 'es', country: 'ni', monthly: 9000, start: '2022-03-01', end: '2026-12-15', ending: 'fired', vacation: 8 });
    expect([status, cache, body.ok]).toEqual([200, 'no-store', true]);
    expect(body.headline).toContain('C$');
    expect(body.lines).toHaveLength(3);
  });
  it('says what is missing instead of guessing, and refuses what is not a sum', async () => {
    expect((await sum({ kind: 'loan', get: '5000' })).body).toMatchObject({ ok: false, error: 'missing_or_impossible' });
    expect((await sum({ kind: 'horoscope' })).status).toBe(400);
    expect((await sum('not json')).status).toBe(400);
    expect((await sum([1, 2])).status).toBe(400);
  });
  it('writes a paper, says what to ask next, and keeps nothing', async () => {
    const paper = async (body: unknown) => {
      const answer = await preparePaper(new Request('https://yavaya.lat/api/roxi/letters', { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body) }));
      return { status: answer.status, cache: answer.headers.get('cache-control'), body: await answer.json() };
    };
    const { status, cache, body } = await paper({ kind: 'debt_deal', language: 'es', me: 'Ana', other: 'Luis', money: 10000, currency: 'NIO', times: 3, first: '2027-01-31' });
    expect([status, cache, body.ok]).toEqual([200, 'no-store', true]);
    expect(body.text).toContain('28 de febrero de 2027');
    expect(body.still_missing.map(({ field }: { field: string }) => field)).toEqual(['place', 'date']);
    // What they said is after the #, which no browser sends.
    expect(new URL(body.link).pathname).toBe('/roxi/cartas/acuerdo-de-pago');
    expect(new URL(body.link).search).toBe('');
    expect((await paper({ kind: 'horoscope' })).status).toBe(400);
    expect((await paper('not json')).status).toBe(400);
  });
  it('gives prices to her own service without a session, and counts it', async () => {
    const answer = await priceCheck(new Request('https://yavaya.lat/api/roxi/price?q=bicicleta&language=es', { headers: { 'x-forwarded-for': '203.0.113.9' } }));
    expect(answer.status).toBe(200);
  });
});
