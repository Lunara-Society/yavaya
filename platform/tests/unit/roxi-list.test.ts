import { afterEach, describe, expect, it, vi } from 'vitest';
import { PHRASES } from '@/server/domains/roxi/writing/intents';
import { applyList, joinLists, listIn, MOST_THINGS, NO_LIST, readList, same, total, usual, type List } from '@/server/domains/roxi/writing/list';
import { storeAnswer, storedList, storeList } from '@/ui/roxi/list-store';
import { writingWords } from '@/i18n/writing';
import { talk } from '@/server/domains/roxi/writing/talk';

const things = (text: string, talking = false) => { const order = listIn(text, talking); return order && 'things' in order ? [order.how, ...order.things.map(({ what, price }) => (price === undefined ? what : `${what} = ${price}`))] : order?.how ?? null; };
const after = (...said: string[]): List => said.reduce((list, text) => applyList(list, listIn(text, true)!).list, NO_LIST);
const says = (messages: string[]) => talk(messages, { locale: 'es', today: new Date('2026-12-28T00:00:00Z'), place: 'web', country: 'ni' });

describe('the shopping list, as people say it', () => {
  it('writes down what is said, with its measure and its price', () => {
    expect(things('apunta arroz, dos libras de queso y jabón en mi lista')).toEqual(['add', 'Arroz', 'Dos libras de queso', 'Jabón']);
    expect(things('ponme en la lista media libra de mantequilla a C$45')).toEqual(['add', 'Media libra de mantequilla = 45']);
    // A half is not lost: with its sign, with a bar or in words.
    expect(things('apunta 7½ libras de cerdo, 1/2 libra de queso y 2 libras y media de arroz en mi lista')).toEqual(['add', '7½ libras de cerdo', '1/2 libra de queso', '2 libras y media de arroz']);
    expect(things('lista del súper: leche, pan, café y azúcar')).toEqual(['add', 'Leche', 'Pan', 'Café', 'Azúcar']);
    expect(things('anota en la lista que hay que comprar gas')).toEqual(['add', 'Gas']);
    expect(things('add milk and bread to my shopping list')).toEqual(['add', 'Milk', 'Bread']);
    expect(things('y tortillas', true)).toEqual(['add', 'Tortillas']);
    expect(things('necesito comprar una escoba y cloro', true)).toEqual(['add', 'Una escoba', 'Cloro']);
  });
  it('knows that rice, cheese and soap are for the shop, though they do not say "list"', () => {
    expect(things('Apunta arroz, queso y jabón')).toEqual(['add', 'Arroz', 'Queso', 'Jabón']);
    expect(things('anotá un cartón de huevos y una libra de café')).toEqual(['add', 'Un cartón de huevos', 'Una libra de café']);
    expect(things('hay que comprar tomates, pan y aceite')).toEqual(['add', 'Tomates', 'Pan', 'Aceite']);
    for (const other of ['necesito comprar arroz', 'necesito comprar un carro y una moto', 'anota que vendí queso', 'apunta 200 de arroz', 'anota gas 350', 'apunta que doña María me debe 200 del arroz', 'anota el papel de la moto', 'anota la receta del arroz con leche', 'anota Juan, Pedro y María', 'apunta mi cita con el doctor', 'pon a hervir arroz']) expect(things(other), other).toBeNull();
  });
  it('crosses off, takes off, prices, shows and empties', () => {
    expect(things('ya compré el queso, me costó 95', true)).toEqual(['got', 'Queso = 95']);
    expect(things('el jabón 35', true)).toEqual(['price', 'Jabón = 35']);
    expect(things('quita el jabón de la lista')).toEqual(['take', 'Jabón']);
    for (const text of ['qué me falta en la lista?', 'mi lista', 'leeme la lista']) expect(things(text), text).toBe('show');
    expect(things('qué me falta?', true)).toBe('show');
    expect(things('borra la lista')).toBe('empty');
    expect(things('quita lo comprado', true)).toBe('tidy');
  });
  it('is not taken by another list, by somebody who is ready, nor by another subject', () => {
    for (const text of ['quiero una lista de precios', 'ya estoy lista', 'hacer una lista de tareas', 'arroz, frijoles y queso']) expect(listIn(text, false), text).toBeNull();
    for (const text of ['cuánto es el 15% de 800', 'busco una refri usada', 'gracias', 'no', '¿cuánto cuesta el pasaporte?', 'quiero vender mi moto', 'recordame comprar pan mañana']) expect(listIn(text, true), text).toBeNull();
    const taken = Object.values(PHRASES).flatMap((lines) => lines.split('|')).filter((line) => listIn(line, false));
    // These are the list, and open it.
    expect(taken.map((line) => [line, listIn(line, false)?.how])).toEqual([['lista del súper', 'show'], ['lista de compras para la semana', 'show']]);
  });
  it('knows a thing by its other ways of writing it', () => {
    for (const [a, b] of [['Frijoles', 'frijol'], ['2 libras de queso', 'el queso'], ['Jabón', 'jabon'], ['Una docena de huevos', 'huevos'], ['Limones', 'limón']] as const) expect(same(a, b), a).toBe(true);
    for (const [a, b] of [['Queso', 'Queso crema'], ['Arroz', 'Harina'], ['Papas', 'Papel']] as const) expect(same(a, b), a).toBe(false);
  });
  it('keeps count, and says what was not there', () => {
    const list = after('apunta arroz, dos libras de queso y jabón en mi lista', 'el queso me costó 95.50', 'ya compré el arroz a 38', 'y un arroz blanco');
    expect(list.things).toEqual([{ what: 'Arroz', done: true, price: 38 }, { what: 'Dos libras de queso', price: 95.5 }, { what: 'Jabón' }, { what: 'Arroz blanco' }]);
    expect([total(list.things), total(list.things, true)]).toEqual([133.5, 38]);
    expect(applyList(list, { how: 'take', things: [{ what: 'Cloro' }] }).missed).toEqual(['Cloro']);
    // The same message twice, by a bad connection, writes once.
    expect(after('apunta pan en mi lista', 'apunta pan en mi lista').things).toHaveLength(1);
    // Bought last week and needed again.
    expect(after('apunta pan en mi lista', 'ya compré el pan', 'me falta pan').things).toEqual([{ what: 'Pan' }]);
  });
  it('remembers what they buy again and again', () => {
    let list = after('apunta pan, leche y sal en mi lista', 'ya compré el pan', 'ya compré la leche', 'quita lo comprado');
    expect(list).toEqual({ things: [{ what: 'Sal' }], often: { Pan: 1, Leche: 1 } });
    list = applyList(applyList(applyList(list, listIn('me falta la leche', true)!).list, listIn('ya compré la leche', true)!).list, { how: 'empty' }).list;
    expect(usual(list)).toEqual(['Leche', 'Pan']);
    expect(usual(applyList(list, { how: 'add', things: [{ what: 'Pan' }] }).list)).toEqual(['Leche']);
  });
  it('joins two telephones without losing anything', () => {
    const [one, two] = [after('apunta pan y leche en mi lista', 'ya compré el pan'), after('apunta pan a 20 y sal en mi lista')];
    expect(joinLists(one, two).things).toEqual([{ what: 'Pan', done: true, price: 20 }, { what: 'Leche' }, { what: 'Sal' }]);
  });
  it('takes nothing strange from outside', () => {
    expect(readList(null)).toEqual(NO_LIST);
    expect(readList({ things: [{ what: '  Pan ' }, { what: 5 }, null, { what: 'Sal', done: 'yes', price: -4 }, { what: 'a'.repeat(500), price: 3 }], often: { Pan: 2, Sal: 'x' } })).toEqual({ things: [{ what: 'Pan' }, { what: 'Sal' }, { what: 'a'.repeat(60), price: 3 }], often: { Pan: 2 } });
    expect(readList({ things: Array.from({ length: 900 }, (_, i) => ({ what: `Cosa ${i}` })) }).things).toHaveLength(MOST_THINGS);
  });
});

describe('on a telephone that is of the whole family', () => {
  afterEach(() => vi.unstubAllGlobals());
  it('shows the list of a member to nobody else, and what somebody without an account wrote goes on with them', () => {
    const kept = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, value) });
    const list: List = { things: [{ what: 'Pan' }], often: { Pan: 2 } };
    storeList({ list, version: 3, waiting: true, who: 'ana' });
    expect(storedList('ana')).toEqual({ list, version: 3, waiting: true, who: 'ana' });
    expect(storedList('beto')).toEqual({ list: NO_LIST, who: 'beto' });
    expect(storedList()).toEqual({ list: NO_LIST });
    storeList({ list });
    expect(storedList('ana')).toEqual({ list, who: 'ana' });
    storeAnswer({ ...list, version: 4 }, 'ana');
    expect([storedList('ana').version, storedList().list]).toEqual([4, NO_LIST]);
  });
});

describe('in the conversation', () => {
  it('does what the page with free hands proposes to say', () => {
    for (const locale of ['es', 'en'] as const) {
      const does = writingWords(locale).say.aloud.map((text) => talk([text], { locale, today: new Date('2026-12-28T00:00:00Z'), place: 'web', country: 'ni' }).do);
      expect(does).toEqual(['list', 'ask_ad', 'math']);
    }
  });
  it('goes on with it without its name, and leaves it for something else', () => {
    expect(says(['apunta arroz en mi lista', 'y tortillas'])).toMatchObject({ do: 'list', order: { how: 'add', things: [{ what: 'Tortillas' }] } });
    expect(says(['apunta arroz en mi lista', 'nada más'])).toMatchObject({ do: 'words', key: 'ok' });
    expect(says(['apunta arroz en mi lista', 'quiero vender mi moto'])).toMatchObject({ do: 'ask_ad' });
    expect(says(['apunta arroz en mi lista', 'cuánto es el 15% de 800'])).toMatchObject({ do: 'math' });
    expect(says(['recordame llevar la lista del mandado mañana a las 5'])).toMatchObject({ do: 'remind' });
    // The notebook is still the notebook.
    expect(says(['anota que doña María me debe 200'])).toMatchObject({ do: 'note' });
    expect(says(['apunta que mi hija se llama Sofía'])).toMatchObject({ do: 'remember' });
  });
});
