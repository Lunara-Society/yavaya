import { describe, expect, it } from 'vitest';
import { addDays, addMonths, daysBetween, isDay } from '@/config/business-calendar';
import { BUSINESS_PLANS as P } from '@/config/business-rules';
import { createTranslator } from '@/i18n';
import { freeDays, nextMonth } from '@/server/domains/plans/base';
import { ownPath } from '@/server/domains/plans/team';
import { planIn } from '@/server/domains/roxi/writing/plans';
import { talk } from '@/server/domains/roxi/writing/talk';
import { leavesFrom, sayPhone } from '@/app/planes/words';

/** "Planes para negocios" (docs/PLANS-BUSINESS.md): the days, the price and how people ask about it. */
describe('the days', () => {
  it('are counted on the calendar', () => {
    expect(addDays('2026-12-28', 29)).toBe('2027-01-26');
    expect(daysBetween('2026-12-28', '2027-01-26')).toBe(29);
    expect(addMonths('2027-01-27', 1)).toBe('2027-02-27');
    expect(addMonths('2027-01-31', 1)).toBe('2027-02-28');
    expect(addMonths('2026-12-15', 12)).toBe('2027-12-15');
    expect(['2026-12-28', '2026-02-30', '28/12/2026', '', '2026-13-01'].map(isDay)).toEqual([true, false, false, false, false]);
  });
  it('that are free are thirty, with the first, and the first charge is the day after the last one', () => {
    expect(freeDays('2026-12-28')).toEqual({ freeUntil: '2027-01-26', askOn: '2027-01-21', chargeOn: '2027-01-27' });
  });
  it('that are paid begin where the last ones ended', () => {
    expect(nextMonth({ freeUntil: '2027-01-26', paidUntil: null }, '2027-01-22')).toEqual({ from: '2027-01-27', until: '2027-02-26' });
    // Some days late: the month is still the one that began.
    expect(nextMonth({ freeUntil: '2027-01-26', paidUntil: '2027-02-26' }, '2027-03-03')).toEqual({ from: '2027-02-27', until: '2027-03-26' });
    // After a long while, nobody pays for the days without service.
    expect(nextMonth({ freeUntil: '2027-01-26', paidUntil: '2027-02-26' }, '2027-06-10')).toEqual({ from: '2027-06-10', until: '2027-07-09' });
    expect(nextMonth({ freeUntil: null, paidUntil: null }, '2027-02-10')).toEqual({ from: '2027-02-10', until: '2027-03-09' });
  });
  it('are on the almanac with their name', () => {
    const leaves = leavesFrom('2026-12-26', createTranslator('es'), 'es');
    expect(leaves.map(({ n }) => n)).toEqual([1, P.almanac.firstImages, P.almanac.video, P.almanac.otherImages, P.founder.freeDays + 1 - P.warnDaysBefore, P.founder.freeDays]);
    expect(leaves[0]).toMatchObject({ number: '26', month: 'diciembre', weekday: 'sábado', sunday: false });
    expect(leaves[5]).toMatchObject({ number: '24', month: 'enero', weekday: 'domingo', sunday: true });
  });
});

describe('the page of a business', () => {
  it('is one of ours', () => {
    expect(ownPath('/mercadito/abc')).toBe('/mercadito/abc');
    expect(ownPath('https://otra.example/mercadito/abc')).toBeNull();
    expect(ownPath('javascript:alert(1)')).toBeNull();
    expect(ownPath('')).toBeNull();
  });
  it('says the telephone of the team as people read it', () => { expect(sayPhone('https://wa.me/50512345678')).toBe('1234 5678'); });
});

describe('what the page promises', () => {
  it('is the same offer in the two languages, and never a plan that nobody approved', () => {
    expect(P.plus.open).toBe(false);
    expect(P.founder.priceMinor).toBeLessThan(P.normal.priceMinor);
    for (const locale of ['es', 'en'] as const) {
      const t = createTranslator(locale);
      expect(t('plans.promo.left', { n: 3, places: 50, date: 'X' })).toMatch(/3.*50.*X/);
    }
  });
});

const about = { locale: 'es' as const, today: new Date('2026-12-26T18:00:00Z'), country: 'NI', place: 'web' as const };
describe('how people ask Roxi', () => {
  it('is understood', () => {
    for (const text of ['¿Qué es el plan fundador?', 'quiero el plan para mi negocio', '¿Cuánto cuesta promocionar mi negocio?', 'me hablaron de 30 días gratis', 'quiero que me hagan la página de mi negocio', '¿me hacen un video para mi negocio?', '¿Cómo promociono mi pulpería?', 'necesito publicidad para mi comedor', 'how much to advertise my business?']) {
      expect(talk([text], about).do, text).toBe('plans');
    }
  });
  it('is not mistaken for something else', () => {
    for (const text of ['ayúdame con un plan de negocios', 'quiero hacer un plan de ahorro', 'me dieron 30 días de vacaciones', 'vendo tortillas', 'soy fundador de una empresa', 'cómo quito la publicidad de mi teléfono', 'quiero hacer un video de cumpleaños']) {
      expect(planIn(text), text).toBe(false);
    }
  });
});
