import { describe, expect, it } from 'vitest';
import { aidWords } from '@/i18n/aid';
import { AID_FOR, AID_IDS, AID_READ, AIDS, aidsIn, ageFits, isNews } from '@/server/domains/roxi/guides/aid';
import { PAY_COUNTRIES } from '@/server/domains/roxi/guides/pay';
import { agendaIn } from '@/server/domains/roxi/writing/agenda';
import { aidIn } from '@/server/domains/roxi/writing/aid';
import { INTENTS, PHRASES } from '@/server/domains/roxi/writing/intents';
import { answerAid, AID_PAGE } from '@/server/domains/roxi/writing/reply-aid';
import { talk } from '@/server/domains/roxi/writing/talk';
import { ASKED, ASKED_FOR_REAL, ASKED_LAST, ASKED_LATER, NOT_A_GUIDE } from '../fixtures/roxi-everyday';

const NOW = new Date('2026-12-26T15:00:00Z');
const es = aidWords('es');
const told = (...turns: string[]) => {
  const say = talk(turns, { locale: 'es', today: NOW, place: 'web' }) as { do: string; who?: string; age?: number; country?: string };
  return [say.do, say.who, say.country, say.age];
};

describe('what a government gives (docs/roxi/AID.md)', () => {
  it('has a source for every line, and never an amount without its money and how often', () => {
    for (const id of AID_IDS) {
      const { sources, gives, for: whom, from, to } = AIDS[id];
      expect(sources.length, id).toBeGreaterThan(0);
      for (const source of sources) expect(() => new URL(source), id).not.toThrow();
      expect(sources.every((source) => source.startsWith('https://')), id).toBe(true);
      expect(whom.length, id).toBeGreaterThan(0);
      if (gives) expect(gives.amount > 0 && (gives.upTo === undefined || gives.upTo > gives.amount), id).toBe(true);
      if (from && to) expect(to, id).toBeGreaterThan(from);
    }
    expect(AID_READ <= new Date().toISOString().slice(0, 10)).toBe(true);
  });
  it('says the same numbers in both languages', () => {
    // Every number of a text. Matches "250", "3,500" and "1.940.076"; rejects "INVUR". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%5Cd%5B%5Cd.%2C%5D*
    const numbers = (text: string) => (text.match(/\d[\d.,]*/g) ?? []).map((one) => one.replace(/\D/g, '')).filter((one) => one.length > 1).sort();
    for (const id of AID_IDS) {
      const [a, b] = [es.aids[id], aidWords('en').aids[id]];
      for (const part of ['what', 'know'] as const) expect(new Set(numbers(b[part] ?? '')), `${id} ${part}`).toEqual(new Set(numbers(a[part] ?? '')));
      for (const part of ['take', 'where', 'know'] as const) expect(Boolean(a[part]), `${id} ${part}`).toBe(Boolean(b[part]));
    }
  });
  it('has something for an older person and for a child at school in the seven countries', () => {
    for (const country of PAY_COUNTRIES) for (const who of ['old', 'school'] as const) expect(aidsIn(country, who).length, `${country} ${who}`).toBeGreaterThan(0);
  });
  it('compares the age with what is asked for', () => {
    expect(ageFits(AIDS.gt_old, 63)).toEqual({ early: 2 });
    expect(ageFits(AIDS.gt_old, 65)).toBe('yes');
    expect(ageFits(AIDS.mx_women, 66)).toBe('late');
    expect(ageFits(AIDS.gt_old, undefined)).toBeNull();
    expect(ageFits(AIDS.pa_food, 30)).toBeNull();
  });
});

describe('asking Roxi for it', () => {
  it('asks for whom and where, one thing at a time', () => {
    expect(told('¿Qué ayuda me toca?')).toEqual(['aid', undefined, undefined, undefined]);
    expect(told('¿Qué ayuda me toca?', 'Una persona mayor')).toEqual(['aid', 'old', undefined, undefined]);
    expect(told('¿Qué ayuda me toca?', 'Una persona mayor', 'Guatemala')).toEqual(['aid', 'old', 'gt', undefined]);
    for (const who of AID_FOR) expect(told('¿Qué ayuda me toca?', es.who[who], 'Honduras').slice(0, 3)).toEqual(['aid', who, 'hn']);
  });
  it.each([
    ['mi mamá tiene 72 años y no tiene pensión, ¿qué ayuda del gobierno hay en El Salvador?', 'old', 'sv', 72], ['quiero una beca para mi hija en Costa Rica', 'school', 'cr', undefined], ['¿cómo pido el 120 a los 65?', 'old', 'pa', undefined], ['¿qué bonos hay en México para una mujer de 62 años?', 'old', 'mx', 62],
    ['hay algún bono para madres solteras en Honduras', 'food', 'hn', undefined], ['bono de vivienda en Nicaragua', 'home', 'ni', undefined], ['¿el IMAS me ayuda si estoy embarazada?', 'baby', 'cr', undefined], ['¿cómo saco la pensión reducida?', 'old', 'ni', undefined], ['subsidio al gas en El Salvador', 'food', 'sv', undefined],
    ['mi papá está en silla de ruedas, tiene 40 años, ¿hay alguna ayuda del gobierno en Panamá?', 'disability', 'pa', 40], ['what government help can my grandmother get in Mexico?', 'old', 'mx', undefined],
  ])('understands "%s"', (text, who, country, age) => { expect(told(text)).toEqual(['aid', who, country, age]); });
  it('goes on with it: another person, an age, another country', () => {
    expect(told('qué ayuda del gobierno hay para mi abuela en Panamá', '¿y para mi hijo que va a la escuela?')).toEqual(['aid', 'school', 'pa', undefined]);
    expect(told('¿Qué ayuda me toca?', 'Una persona mayor', 'Guatemala', 'tiene 63')).toEqual(['aid', 'old', 'gt', 63]);
    expect(told('¿Qué ayuda me toca?', 'Una persona mayor', 'Guatemala', '¿y en Honduras?')).toEqual(['aid', 'old', 'hn', undefined]);
    expect(told('¿Qué ayuda me toca?', 'no sé')[0]).toBe('aid');
    expect(told('¿Qué ayuda me toca?', 'no gracias')[0]).toBe('words');
  });
  it('leaves everything else to who it belongs to', () => {
    const others = [...INTENTS.flatMap((what) => PHRASES[what]!.split('|')), ...[ASKED, ASKED_LATER, ASKED_LAST, ASKED_FOR_REAL].flatMap((all) => all.map(([text]) => text)), ...NOT_A_GUIDE];
    expect(others.length).toBeGreaterThan(2000);
    expect(others.filter((text) => aidIn(text, null, es.who))).toEqual([]);
    // Nor does "¿qué tengo hoy?", which was born with the simple screen.
    // "Mis recordatorios" was answered with everything that she knows of them; now, with the reminders.
    const reminders = PHRASES.what_you_know!.split('|');
    expect(others.filter((text) => agendaIn(text) && !reminders.includes(text))).toEqual([]);
    expect(['¿Qué tengo hoy?', 'qué tengo para mañana', 'mis recordatorios', 'qué tengo hoy que me duele la cabeza'].map(agendaIn)).toEqual(['today', 'tomorrow', 'all', null]);
    for (const text of ['cuánto me toca de bono 14', 'ayúdame a escribir una carta a la alcaldía', 'ayuda con mi estado de cuenta', 'me despidieron, ¿qué me toca?', 'ayuda, me están robando', 'necesito ayuda', 'vendo una cama con ayuda de mi hermano', '¿cómo pido la pensión alimenticia?']) expect(told(text)[0], text).not.toBe('aid');
  });
});

describe('what she answers', () => {
  it('tells the amount, the age, what to take, where, and that it is free', () => {
    const { facts, small, links } = answerAid({ who: 'old', country: 'gt', age: 63 }, 'es', NOW);
    expect(facts).toHaveLength(1);
    expect(facts![0]).toMatchObject({ title: 'Aporte del Adulto Mayor', prices: [{ label: 'Dan', amount: expect.stringMatching(/^Q\s?500 al mes$/) }], phones: [{ label: 'Llamar, extensión 9331', number: '2422-2500' }] });
    expect(facts![0]!.lines[0]).toBe('Es desde los 65 años: faltan 2.');
    expect(small).toMatch(/gratis.*estafa.*decide es la oficina.*25 de diciembre de 2026/);
    expect(links[0]!.href).toBe(`${AID_PAGE}?pais=gt`);
  });
  it('puts first the one that their age allows', () => {
    expect(answerAid({ who: 'old', country: 'mx', age: 62 }, 'es', NOW).facts!.map(({ title }) => title)).toEqual(['Pensión Mujeres Bienestar', 'Pensión para Adultos Mayores']);
    expect(answerAid({ who: 'old', country: 'mx', age: 70 }, 'es', NOW).facts!.map(({ title }) => title)).toEqual(['Pensión para Adultos Mayores', 'Pensión Mujeres Bienestar']);
  });
  it('says that it found nothing, and never invents one', () => {
    const { lines, facts, links } = answerAid({ who: 'disability', country: 'ni' }, 'es', NOW);
    expect(facts).toBeUndefined();
    expect(lines[0]).toContain('no te voy a inventar una');
    expect(links.map(({ href }) => href)).toEqual(['/community', `${AID_PAGE}?pais=ni`]);
  });
  it('never promises it, in any country', () => {
    for (const locale of ['es', 'en'] as const) for (const id of AID_IDS) expect(Object.values(aidWords(locale).aids[id]).join(' '), id).not.toMatch(/te (?:van a dar|corresponde)|vas a recibir|you will (?:get|receive)|garantiza|guaranteed/i);
  });
  it('stops saying what was news when its day passes', () => {
    const lines = (now: string) => answerAid({ who: 'school', country: 'sv' }, 'es', new Date(now)).facts![0]!.lines.join(' ');
    expect(lines('2026-12-26T12:00:00Z')).toContain('25 de enero');
    expect(lines('2027-03-01T12:00:00Z')).not.toContain('25 de enero');
    expect(isNews(AIDS.gt_old, new Date('2040-01-01'))).toBe(true);
  });
});
