import { describe, expect, it } from 'vitest';
import { createTranslator } from '@/i18n';
import { assembleRoundup, roundupText } from '@/server/domains/discovery/roundup';
import type { DistrictPulse } from '@/server/domains/discovery/pulse';
import type { Opportunity } from '@/server/domains/discovery/recent';

/**
 * "Lo nuevo en Yavaya" says only what happened inside the week: counts from
 * the district pulse, highlights from the public opportunities that appeared
 * in those seven days, and a quiet week said plainly.
 */

const NOW = new Date('2026-12-18T15:00:00Z');
const DAY_MS = 86_400_000;
const PRICE_MINOR = 350_000;
const BASE = 'https://yavaya.lat';

const pulse = (week: number): DistrictPulse => ({ today: 0, week, near: false, empty: week === 0 });

const opportunity = (id: string, daysAgo: number, extra: Partial<Opportunity> = {}): Opportunity => ({
  kind: 'listing',
  id,
  href: `/mercadito/${id}`,
  title: `Cosa ${id}`,
  topic: 'home',
  price: null,
  payText: null,
  placeName: 'Managua',
  at: new Date(NOW.getTime() - daysAgo * DAY_MS),
  photoId: null,
  ...extra,
});

const text = (roundup: ReturnType<typeof assembleRoundup>) =>
  roundupText(roundup, { t: createTranslator('es'), locale: 'es-419', baseUrl: BASE, money: (minor, currency) => `${currency} ${minor / 100}` });

describe('weekly roundup', () => {
  it('keeps only districts with something new, busiest first, and adds them up', () => {
    const roundup = assembleRoundup({ mercadito: pulse(2), work: pulse(5), animals: pulse(0), barrio: pulse(1) }, [], { now: NOW, limit: 5 });
    expect(roundup.districts).toEqual([
      { key: 'work', week: 5 },
      { key: 'mercadito', week: 2 },
      { key: 'barrio', week: 1 },
    ]);
    expect(roundup.total).toBe(8);
  });

  it('drops highlights from before the week and caps them, newest first', () => {
    const items = [opportunity('a', 1), opportunity('old', 9), opportunity('b', 0.5), opportunity('c', 3)];
    const roundup = assembleRoundup({}, items, { now: NOW, limit: 2 });
    expect(roundup.newest.map((item) => item.id)).toEqual(['b', 'a']);
  });

  it('says a quiet week is quiet and invents nothing', () => {
    const body = text(assembleRoundup({ mercadito: pulse(0) }, [opportunity('old', 10)], { now: NOW, limit: 5 }));
    expect(body).toContain('Esta semana no hubo novedades publicadas');
    expect(body).not.toContain('Cosa old');
    expect(body).not.toContain('cosas nuevas');
  });

  it('writes district names, prices, pay and a link to each real page', () => {
    const items = [
      opportunity('bici', 1, { price: { minor: PRICE_MINOR, currency: 'NIO' } }),
      opportunity('job', 2, { kind: 'job', href: '/work/posts/job', title: 'Cajera', payText: 'C$ 9.000 al mes' }),
    ];
    const body = text(assembleRoundup({ mercadito: pulse(1), work: pulse(1) }, items, { now: NOW, limit: 5 }));
    expect(body).toContain('2 cosas nuevas esta semana:');
    expect(body).toContain('• Mercadito: 1');
    expect(body).toContain('• Trabajo: 1');
    expect(body).toContain('• Cosa bici · NIO 3500 · Managua');
    expect(body).toContain(`${BASE}/mercadito/bici`);
    expect(body).toContain('• Cajera · C$ 9.000 al mes · Managua');
    expect(body).toContain(`${BASE}/work/posts/job`);
  });
});
