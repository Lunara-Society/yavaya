import { describe, expect, it } from 'vitest';
import { GREETING, newYear, OCCASIONS } from '@/config/greeting';
import { greetingWords } from '@/i18n/greeting';
import { birthdayOf, birthdayTold, greetIn } from '@/server/domains/roxi/writing/greet';
import { INTENTS, PHRASES } from '@/server/domains/roxi/writing/intents';
import { known } from '@/server/domains/roxi/writing/reply-known';
import { talk } from '@/server/domains/roxi/writing/talk';
import { cleanPerson, linkFor, readLink, startAt, typed } from '@/ui/greeting/link';
import { NAME_AT } from '@/ui/greeting/tune';
import { ASKED, ASKED_FOR_REAL, ASKED_LAST, ASKED_LATER, NOT_A_GUIDE } from '../fixtures/roxi-everyday';

const NOW = new Date('2026-12-26T15:00:00Z');
const told = (text: string) => { const say = talk([text], { locale: 'es', today: NOW, place: 'web' }) as { do: string; occasion?: string; name?: string }; return [say.do, say.occasion, say.name]; };

describe('the link that carries a greeting (docs/roxi/GREETING.md)', () => {
  it('goes and comes back the same', () => {
    for (const occasion of OCCASIONS) for (const [name, from] of [['María José', 'Rosa y los niños'], ['D’Ángelo', ''], ['Ana & Luis', 'J. R.'], ['Ñandú', 'Tía Chepa']] as const) {
      const sent = { occasion, name, from, message: 2 };
      expect(readLink(new URL(linkFor(sent), 'https://yavaya.lat').hash)).toEqual({ ...sent, open: true });
    }
    expect(readLink(new URL(startAt('birthday', 'Mamá'), 'https://yavaya.lat').hash)).toMatchObject({ name: 'Mamá', open: false });
  });
  it('sends nothing to the server: it is all after the "#"', () => { expect(linkFor({ occasion: 'birthday', name: 'Zoraida', from: 'Beto', message: 0 }).split('#')[0]).toBe('/felicita'); });
  it.each([['Llama al 8888-0000', 'Llama al -'], ['<script>', 'script'], ['a/b', 'ab']])('takes out of "%s" what no name has', (dirty, clean) => { expect(cleanPerson(dirty, 24)).toBe(clean); });
  it.each(['estafa.com', 'www.malo', 'visita malo.net', '12345', '...', '', null, 7])('and does not take "%s" for a name', (dirty) => { expect(cleanPerson(dirty, 24)).toBe(''); });
  it('is not broken by what somebody else writes in it', () => {
    expect(readLink('')).toBeNull();
    expect(readLink('#o=otra&p=Ana')).toBeNull();
    expect(readLink('#o=birthday&p=Ana&m=99')).toMatchObject({ message: 0 });
    expect(readLink('#o=birthday&p=Ana&m=-1')).toMatchObject({ message: 0 });
    expect(readLink(`#o=birthday&p=${'A'.repeat(500)}`)!.name).toHaveLength(GREETING.name);
  });
  it('lets a surname be written after its space', () => { expect(typed('María ', 24)).toBe('María '); expect(typed('  María', 24)).toBe('María'); });
});

describe('the new year', () => {
  it('is offered from 15 December to 15 January, with the year that begins', () => {
    expect(newYear(new Date(2026, 11, 14))).toBeNull();
    expect(newYear(new Date(2026, 11, 15))).toBe(2027);
    expect(newYear(new Date(2026, 11, 31))).toBe(2027);
    expect(newYear(new Date(2027, 0, 1))).toBe(2027);
    expect(newYear(new Date(2027, 0, 16))).toBeNull();
  });
});

describe('what is written in it', () => {
  it('fits: the messages, in both languages, and the strings of flags', () => {
    for (const locale of ['es', 'en'] as const) for (const occasion of OCCASIONS) {
      const { messages, rows, example } = greetingWords(locale).occasions[occasion];
      for (const message of messages) expect(message.length, message).toBeLessThanOrEqual(GREETING.message);
      for (const { text } of rows) expect([...text.replace('{year}', '2027')].length, text).toBeLessThanOrEqual(11);
      expect(cleanPerson(example, GREETING.name)).toBe(example);
      expect(NAME_AT[occasion]).toBeLessThan(GREETING.seconds / 1.7);
    }
  });
});

describe('asking Roxi for one', () => {
  it.each([
    ['hazme un video de cumpleaños para mi mamá', 'birthday', 'Mamá'], ['quiero felicitar a mi hermana Sofía por su cumpleaños', 'birthday', 'Sofía'], ['un video de cumpleaños para María José', 'birthday', 'María José'], ['quiero felicitar a carlos porque se graduó', 'congrats', 'Carlos'],
    ['tarjeta de cumpleaños', 'birthday', ''], ['quiero mandar un video de año nuevo a la familia López', 'newyear', 'Familia López'], ['una felicitación de año nuevo', 'newyear', ''], ['make a birthday video for my mom', 'birthday', 'Mom'], ['hoy cumple años mi abuelita, quiero hacerle un video', 'birthday', ''],
    ['necesito un saludo de cumpleaños para doña Chepita', 'birthday', 'Chepita'],
  ])('understands "%s"', (text, occasion, name) => { expect(told(text)).toEqual(['greet', occasion, name]); });
  it('opens the page with the name written', () => {
    const { lines, links } = known({ do: 'greet', occasion: 'birthday', name: 'Mamá' }, { locale: 'es', place: 'web', now: NOW, timeZone: 'America/Managua' })!;
    expect(lines[0]).toContain('Mamá');
    expect(readLink(links[0]!.href.split('#')[1]!)).toMatchObject({ occasion: 'birthday', name: 'Mamá', open: false });
  });
  it('leaves what is to be written, bought or remembered to who it belongs to', () => {
    for (const text of ['escríbeme un mensaje de cumpleaños para mi mamá', 'un poema para el cumpleaños de mi novia', 'recuérdame el cumpleaños de mi mamá el 5 de mayo', 'cuánto cuesta un pastel de cumpleaños', 'te felicito Roxi', 'feliz cumpleaños Roxi', 'feliz año nuevo', 'cuándo es el cumpleaños de mi mamá', 'vendo piñatas para cumpleaños', 'cómo hago un video para vender']) expect(told(text)[0], text).not.toBe('greet');
  });
  it.each([
    ['anota el cumpleaños de ana el 3 de mayo', 'Cumpleaños de ana', '2027-05-03'], ['apunta el cumpleaños de mi mamá: 5 de julio', 'Cumpleaños de mi mamá', '2027-07-05'], ['el cumpleaños de mi hija es el 8 de marzo', 'Cumpleaños de mi hija', '2027-03-08'], ['anota que mi papá cumple el 2 de febrero', 'Mi papá cumple', '2027-02-02'],
    ['recuérdame el cumpleaños de Luis el 9 de abril', 'Cumpleaños de Luis', '2027-04-09'],
  ])('is told a birthday and offers to remind it every year: "%s"', (text, title, day) => { expect(talk([text], { locale: 'es', today: NOW, place: 'web' })).toMatchObject({ do: 'remind', title, day, repeat: 'yearly', sure: false }); });
  it('and does not when they ask something about it', () => { for (const text of ['¿qué le regalo a mi mamá que cumple el 5 de mayo?', 'quiero hacer una fiesta de cumpleaños el 8 de marzo', 'cuánto falta para mi cumpleaños el 3 de mayo', 'pagar la luz el 5 de mayo']) expect(birthdayTold(text), text).toBeNull(); });
  it('knows on the day whose birthday it is', () => {
    expect(['Cumpleaños de ana', 'Mi mamá cumple años', 'cumple de Juan Carlos', 'Pagar la luz'].map(birthdayOf)).toEqual(['Ana', 'Mamá', 'Juan Carlos', null]);
  });
  it('takes nothing of her other skills', () => {
    const others = [...INTENTS.flatMap((what) => PHRASES[what]!.split('|')), ...[ASKED, ASKED_LATER, ASKED_LAST, ASKED_FOR_REAL].flatMap((all) => all.map(([text]) => text)), ...NOT_A_GUIDE];
    expect(others.filter((text) => greetIn(text))).toEqual([]);
  });
});
