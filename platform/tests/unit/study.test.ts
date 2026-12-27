import { describe, expect, it } from 'vitest';
import { STUDY } from '@/config/study';
import { studyWords } from '@/i18n/study';
import { answered, asNotes, dayOf, examDay, forToday, learned, nextIn, nextTurn, readNotes, withNotes, type Card } from '@/ui/study/cards';
import { linkFor, readShared } from '@/ui/study/link';

const card = (over: Partial<Card> = {}): Card => ({ q: 'perro', a: 'dog', box: 0, due: 100, ...over });

describe('notes, as people write them', () => {
  it.each([
    ['¿Capital de Honduras? Tegucigalpa', '¿Capital de Honduras?', 'Tegucigalpa'], ['¿Capital de Honduras? = Tegucigalpa', '¿Capital de Honduras?', 'Tegucigalpa'], ['perro = dog', 'perro', 'dog'], ['perro=dog', 'perro', 'dog'], ['perro - dog', 'perro', 'dog'], ['perro – dog', 'perro', 'dog'],
    ['Agua: H2O', 'Agua', 'H2O'], ['1. Agua: H2O', 'Agua', 'H2O'], ['- perro = dog', 'perro', 'dog'], ['perro\tdog', 'perro', 'dog'], ['2 + 2 = 4', '2 + 2', '4'], ['Independencia = 15 de septiembre de 1821', 'Independencia', '15 de septiembre de 1821'], ['La clase empieza = 8:30', 'La clase empieza', '8:30'], ['auto-escuela = driving school', 'auto-escuela', 'driving school'],
  ])('%s', (line, q, a) => { expect(readNotes(line)).toEqual({ cards: [{ q, a }], alone: [], over: false }); });
  it('takes the answer from the line below', () => {
    expect(readNotes('¿Quién fue Rubén Darío?\nUn poeta nicaragüense\n\nP: ¿Cuántos huesos tiene un adulto?\nR: 206').cards).toEqual([{ q: '¿Quién fue Rubén Darío?', a: 'Un poeta nicaragüense' }, { q: '¿Cuántos huesos tiene un adulto?', a: '206' }]);
  });
  it('tells which ones have no answer, and loses none in silence', () => {
    expect(readNotes('fotosíntesis\nperro = dog\n¿Y esto?')).toMatchObject({ cards: [{ q: 'perro' }], alone: ['fotosíntesis', '¿Y esto?'] });
    expect(readNotes('')).toEqual({ cards: [], alone: [], over: false });
    const many = readNotes(Array.from({ length: STUDY.cards + 5 }, (_, i) => `p${i} = r${i}`).join('\n'));
    expect([many.cards.length, many.over]).toEqual([STUDY.cards, true]);
  });
  it('can be changed, and what was learned stays', () => {
    const cards = readNotes('¿Capital? Tegus\nperro = dog\nAgua: H2O').cards;
    expect(readNotes(asNotes(cards)).cards).toEqual(cards);
    const now = withNotes([card({ box: 3, due: 120 })], [{ q: 'perro', a: 'a dog' }, { q: 'gato', a: 'cat' }], 105);
    expect(now).toEqual([{ q: 'perro', a: 'a dog', box: 3, due: 120 }, { q: 'gato', a: 'cat', box: 0, due: 105 }]);
  });
});

describe('when each one comes back', () => {
  it('waits longer each time that it is known, and begins again when it is not', () => {
    let one = card();
    const waits: number[] = [];
    for (let i = 0; i < 6; i += 1) { const today = one.due; one = answered(one, true, today); waits.push(one.due - today); }
    expect(waits).toEqual([1, 3, 7, 14, 30, 30]);
    expect(answered(one, false, 200)).toMatchObject({ box: 0, due: 200 });
    expect(learned([card({ box: 3 }), card({ box: 2 })])).toBe(1);
  });
  it('comes back the day before the exam, and never after it', () => {
    expect(answered(card({ box: 3 }), true, 100, 110).due).toBe(109);
    expect(answered(card({ box: 0 }), true, 100, 110).due).toBe(101);
    expect(answered(card({ box: 3 }), true, 109, 110).due).toBe(110);
    // Once it is over it is like any other.
    expect(answered(card({ box: 1 }), true, 111, 110).due).toBe(114);
  });
  it('brings the least known first, and one that was missed after three others', () => {
    expect(forToday([card({ box: 2 }), card({ due: 101 }), card({ box: 0 }), card({ box: 1, due: 90 })], 100)).toEqual([2, 3, 0]);
    expect(nextTurn([1, 2, 3, 4, 5], false)).toEqual([2, 3, 4, 1, 5]);
    expect(nextTurn([1], false)).toEqual([1]);
    expect(nextTurn([1, 2], true)).toEqual([2]);
    expect(nextIn([card({ due: 100 }), card({ due: 103 }), card({ due: 103 }), card({ due: 108 })], 100)).toEqual({ days: 3, many: 2 });
    expect(nextIn([card()], 100)).toBeNull();
  });
  it('counts days where they are, and reads the day of the exam', () => {
    expect(dayOf(new Date(2027, 0, 15, 0, 5))).toBe(dayOf(new Date(2027, 0, 15, 23, 55)));
    expect(examDay('2027-01-15')! - dayOf(new Date(2027, 0, 14, 12))).toBe(1);
    expect([examDay(undefined), examDay(''), examDay('mañana')]).toEqual([undefined, undefined, undefined]);
  });
});

describe('a link for a classmate', () => {
  const cards = [{ q: '¿Capital de Honduras?', a: 'Tegucigalpa' }, { q: 'Independencia', a: '15/09/1821' }, { q: 'Guerra Nacional', a: '1856-1857' }];
  it('opens the same cards', async () => {
    const made = (await linkFor({ name: 'Historia', cards }))!;
    expect(made.left).toBe(0);
    expect(await readShared(made.link.split('/repaso')[1]!)).toEqual({ name: 'Historia', cards });
  });
  it('takes no telephones and no addresses, neither out nor in', async () => {
    const bad = [{ q: 'Llámame', a: '8888 0000' }, { q: 'Mira', a: 'estafa.com/x' }, { q: 'http://x', a: 'y' }];
    expect(await linkFor({ name: 'www.x', cards: [...cards, ...bad] })).toMatchObject({ left: 3 });
    expect(await linkFor({ name: 'x', cards: bad })).toBeNull();
    const by = (value: unknown) => `#p=${Buffer.from(JSON.stringify(value)).toString('base64url')}`;
    expect(await readShared(by(['www.x', ['Llámame', '+505 8888 0000'], ['perro', 'dog'], ['uno'], [1, 2]]))).toEqual({ name: '', cards: [{ q: 'perro', a: 'dog' }] });
    for (const wrong of ['', '#', '#z=%%%', '#z=AAAA', '#p=!!', by({}), by('x'), by([]), `#p=${'a'.repeat(STUDY.link + 1)}`]) expect(await readShared(wrong), wrong.slice(0, 20)).toBeNull();
  });
  it('gives up on something packed that grows without end', async () => {
    const { deflateRawSync } = await import('node:zlib');
    const bomb = deflateRawSync(Buffer.from(JSON.stringify(['x', ['a'.repeat(3_000_000), 'b']]))).toString('base64url');
    expect(bomb.length).toBeLessThan(STUDY.link);
    expect(await readShared(`#z=${bomb}`)).toBeNull();
  });
  it('says when it is too long', async () => { expect(await linkFor({ name: 'x', cards: Array.from({ length: 150 }, (_, i) => ({ q: `${i} ${Math.sin(i)} ${'abcdefghij'.repeat(12)}${Math.cos(i)}`, a: `${Math.tan(i)}${Math.sqrt(i)}` })) })).toBeNull(); });
});

it('has the same words in both languages', () => {
  const shape = (words: object) => Object.fromEntries(Object.entries(words).sort(([a], [b]) => a.localeCompare(b)).map(([key, value]) => [key, [...String(value).matchAll(/\{\w+\}/g)].map(([name]) => name).sort()]));
  expect(shape(studyWords('es'))).toEqual(shape(studyWords('en')));
});
