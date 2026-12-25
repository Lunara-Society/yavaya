import { describe, expect, it } from 'vitest';
import { shieldWords } from '@/i18n/shield';
import { writingWords } from '@/i18n/writing';
import { KINDS, kindOf } from '@/server/domains/roxi/shield';
import { IN_COMMON, prints } from '@/server/domains/roxi/writing/alike';
import { check } from '@/server/domains/roxi/writing/scam';
import { HONEST, KEPT, LAST, SCAMS } from '../fixtures/scam-messages';

const share = (a: string, b: string) => { const mine = prints(a); return prints(b).filter((print) => mine.includes(print)).length >= IN_COMMON; };
const whole = (message: ReadonlyArray<string | readonly [string, string]>) => message.map((part) => (typeof part === 'string' ? part : part[0])).join('');

describe('two messages that are almost the same one', () => {
  const all = [...SCAMS, ...HONEST, ...KEPT.scams, ...KEPT.honest, ...LAST.scams, ...LAST.honest];
  const long = all.filter((message) => prints(message).length);

  it('never takes one for another', () => {
    const wrong = all.flatMap((one, i) => all.slice(i + 1).filter((other) => share(one, other)).map((other) => [one, other]));
    expect(wrong).toEqual([]);
  });

  it('knows it with another greeting, amount, ending or way of writing', () => {
    for (const message of long) {
      for (const changed of [`Hola buenas tardes ${message}`, message.replace(/\d+/g, '777'), `${message} Muchas gracias y bendiciones para usted`, message.toUpperCase(), message.normalize('NFD').replace(/[\u0300-\u036f]/g, '')]) expect(share(message, changed), changed).toBe(true);
    }
  });

  it('and with two words changed, nearly always', () => {
    const changed = long.filter((message) => { const words = message.split(' '); words[3] = 'zapato'; words[Math.floor(words.length * 0.7)] = 'mesa'; return share(message, words.join(' ')); });
    expect(changed.length / long.length).toBeGreaterThan(0.85);
  });

  it('a few words are everybody’s', () => { expect(prints('hola, ¿cómo estás? buenas tardes')).toEqual([]); });
});

describe('the ten traps of the page', () => {
  for (const locale of ['es', 'en'] as const) {
    const { kinds, news, howText, neverText } = shieldWords(locale);
    it.each(KINDS)(`${locale}: "%s" gives itself away in what is marked`, (kind) => {
      const { message } = kinds[kind];
      const { level, signs } = check(whole(message));
      expect(level).toBe('stop');
      expect(kindOf(signs)).toBe(kind);
      for (const part of message) if (typeof part !== 'string') expect(signs, part[0]).toContain(part[1]);
      expect(news(kinds[kind].about)).toContain(kinds[kind].about);
    });
    it(`${locale}: never says that something is safe, and says what is kept`, () => {
      expect(JSON.stringify([kinds, writingWords(locale).scam.crowd])).not.toMatch(/es segur[oa]\b|is safe/i);
      expect(howText).toContain('30');
      expect(neverText.length).toBeGreaterThan(40);
    });
  }
});
