import { describe, expect, it } from 'vitest';
import { isFor } from '@/server/search/fit';
import { fold, keyOf, whole, written } from '@/server/search/letters';
import { LITTLE, THINGS } from '@/server/search/names';
import { apart, meant, seek } from '@/server/search/seek';
import { isEmpty, mainOf, understand, wantedIn } from '@/server/search/understand';

const finds = (query: string, text: string): boolean => isFor(understand(query), { title: text });
const said = (query: string) => understand(query).groups.map((group) => group.said);

describe('a word as it is written in ads', () => {
  it.each([
    ['camas', 'Vendo cama'], ['cama', 'Camas nuevas'], ['colchones', 'colchón'], ['colchon', 'Colchones'], ['luces', 'luz led'], ['luz', 'luces'], ['mueble', 'MUEBLES'], ['flores', 'flor'],
    ['refrigeradora', 'refrijeradora'], ['celular', 'SELULAR'], ['lavadora', 'labadora'], ['cocina', 'cosina'], ['bicicleta', 'vicicleta'], ['silla', 'siya'], ['quesillo', 'kesillo'], ['huevos', 'uevos'], ['hielera', 'ielera'], ['zapatos', 'sapatos'],
    ['cocinero', 'cocinera'], ['vendedor', 'vendedoras'], ['negro', 'negra'], ['perro', 'perras'], ['casita', 'casa'], ['mesita', 'mesas'], ['a54', 'Samsung A 54'], ['128 gb', '128GB'], ['tenis', 'Tenis Nike'],
  ])('"%s" finds "%s"', (query, text) => { expect(finds(query, text)).toBe(true); });
  it.each([
    ['moto', 'Motosierra'], ['cama', 'camarón'], ['gas', 'gasolina'], ['puerto', 'puerta'], ['libro', 'una libra'], ['plato', 'plata'], ['a54', 'A53'], ['a54', 'A540'], ['pan', 'pantalón'], ['uñas', 'unas sillas'], ['silla', 'sillón'], ['visita', 'visa'],
  ])('"%s" does not find "%s"', (query, text) => { expect(finds(query, text)).toBe(false); });
  it('keeps the "ñ" only where another word would be read', () => {
    expect(fold('Uñas ACRÍLICAS')).toBe('uñas acrilicas');
    expect(new RegExp(whole(written('uñas'))).test('unas')).toBe(false);
    expect(finds('niño', 'ropa de nino')).toBe(true);
  });
});

describe('what somebody looks for', () => {
  it('leaves out what is not it', () => {
    expect(said('busco una refri para mi mamá en Managua')).toEqual(['refri', 'mama', 'managua']);
    expect(said('hola, quiero comprar zapatos')).toEqual(['zapatos']);
    expect(said('cuarto entre 2 y 3 personas')).toEqual(['cuarto', 'personas']);
    expect(said('para')).toEqual(['para']);
  });
  it('does not look for the words that only ask', () => {
    for (const asked of ['cuánto cuesta una refri', 'precio de una refri', '¿dónde venden refris?', 'cuánto vale la refri']) expect(finds(asked, 'Refri Mabe'), asked).toBe(true);
    expect(said('cuánto cuesta el arroz')).toEqual(['arroz']);
    expect([wantedIn('¿Dónde venden gas?'), wantedIn('cuánto cuesta el arroz'), wantedIn('Zapatos de niña'), wantedIn('hay trabajo en León'), wantedIn('¿cuánto cuesta?')]).toEqual(['gas', 'arroz', 'Zapatos de niña', 'trabajo en León', '']);
  });
  it('knows several of what ends in "is", and that "tenis" is one', () => {
    expect([understand('refris').groups[0]!.thing, understand('bicis').groups[0]!.thing]).toEqual([true, true]);
    expect([finds('refris', 'Refri Mabe'), finds('bicis', 'Bicicleta'), finds('tenis', 'Tenis Nike')]).toEqual([true, true, true]);
  });
  it('reads a name of several words as one', () => {
    expect(said('silla de ruedas usada')).toEqual(['silla de ruedas', 'usada']);
    expect(finds('silla de ruedas', 'Silla de comedor')).toBe(false);
    expect(finds('aire acondicionado', 'Split de 12 mil')).toBe(true);
  });
  it.each([
    ['refri hasta 5 mil córdobas', { most: 5_000, coin: 'NIO' }], ['moto menos de 1,500 dólares', { most: 1_500, coin: 'USD' }], ['moto por US$800', { most: 800, coin: 'USD' }], ['blusa Q100', { most: 100, coin: 'GTQ' }], ['casa de $300 a $500', { least: 300, most: 500, coin: '$' }],
    ['cuarto entre 100 y 200 dólares', { least: 100, most: 200, coin: 'USD' }], ['cuarto en renta 3000 o menos', { most: 3_000 }], ['terreno desde 9000 dólares', { least: 9_000, coin: 'USD' }], ['red bike under 200 dollars', { most: 200, coin: 'USD' }], ['celular 5k', { most: 5_000 }], ['celular hasta cinco mil', { most: 5_000 }], ['celular hasta 2000', { most: 2_000 }],
  ])('reads the price in "%s"', (query, price) => { const { least, most, coin } = understand(query); expect({ least, most, coin }).toEqual({ least: undefined, most: undefined, coin: undefined, ...price }); });
  it.each(['carro del 2015 al 2020', 'carro hasta 2015', 'moto de 125 cc', 'cuarto para 3 personas', 'tele de 55 pulgadas', 'agua de menos de 5 litros', 'iphone 11'])('sees no price in "%s"', (query) => { const { least, most } = understand(query); expect([least, most]).toEqual([undefined, undefined]); });
  it('reads what it must not be', () => {
    const look = understand('bicicleta que no sea usada ni rota');
    expect(look.without.map(({ said: word }) => word)).toEqual(['usada', 'rota']);
    expect(look.parts.map(({ rest }) => rest)).toEqual(['bicicleta que no sea rota', 'bicicleta que no sea usada']);
    expect(understand('moto -honda').without[0]!.said).toBe('honda');
    // What an ad has "without" is something that it says.
    expect(understand('casa sin fiador').without).toEqual([]);
    expect(finds('casa sin fiador', 'Casa sin depósito ni fiador')).toBe(true);
  });
  it('knows the state that a seller marks', () => {
    const one = (condition: string) => ({ title: 'Cama', condition });
    expect(['new', 'like_new', 'used', 'for_parts'].filter((condition) => isFor(understand('cama nueva'), one(condition)))).toEqual(['new', 'like_new']);
    expect(['new', 'like_new', 'used', 'for_parts'].filter((condition) => isFor(understand('cama que no sea usada'), one(condition)))).toEqual(['new', 'like_new']);
    expect(isFor(understand('cama nueva'), { title: 'Cama nueva', condition: 'not_applicable' })).toBe(true);
  });
  it('takes each part off by itself, and the rest still reads', () => {
    const look = understand('refri barata que no sea usada hasta 5000 córdobas');
    expect(look.cheapest).toBe(true);
    expect(Object.fromEntries(look.parts.map(({ kind, rest }) => [kind, rest]))).toEqual({ most: 'refri barata que no sea usada', without: 'refri barata hasta 5000 córdobas', cheapest: 'refri que no sea usada hasta 5000 córdobas' });
  });
  it('is about the thing, and not about what is done with it', () => {
    expect(mainOf(understand('red bike'))!.said).toBe('bike');
    expect(mainOf(understand('trabajo de mesero'))!.said).toBe('mesero');
    expect(mainOf(understand('alquiler de casa'))!.said).toBe('casa');
  });
  it.each(['%', '', '   ', '我要买', '$', '-'])('has nothing to look for in "%s"', (query) => { expect(isEmpty(understand(query))).toBe(true); });
  it('reads no more than the box takes', () => { expect(understand('cama '.repeat(5_000)).query.length).toBeLessThanOrEqual(80); });
  it.each(['constructor', '__proto__', 'toString', '((((', 'a'.repeat(80), '9'.repeat(80), 'hasta hasta hasta 5 5 5', 'que no sea', 'entre y 5', '$$$ 5 $$$', '\\ [a-z]+ (?<!x)'])('is not broken by "%s"', (query) => {
    const look = understand(query);
    for (const { own, any } of [...look.groups, ...look.without]) expect(() => [new RegExp(own), new RegExp(any)]).not.toThrow();
    expect(() => isFor(look, { title: query, text: 'Cama' })).not.toThrow();
  });
});

describe('the list of names', () => {
  it('has no name that is a little word, and no line that is there twice', () => {
    const names = THINGS.flatMap((line) => line.replace(/^~/, '').split('>')[0]!.replace('|', ' ').split(' ').filter(Boolean));
    expect(names.filter((name) => LITTLE.has(name))).toEqual([]);
    expect(new Set(THINGS.map((line) => line.split(' ')[0])).size).toBe(THINGS.length);
  });
  it('finds each name from each other name of its line', () => {
    const lost: string[] = [];
    for (const line of THINGS) {
      const names = line.replace(/^~/, '').split('>')[0]!.replace('|', ' ').split(' ').filter(Boolean).map((name) => name.replaceAll('_', ' '));
      for (const one of names) for (const other of names) if (!finds(one, `Vendo ${other} bonito`)) lost.push(`${one} → ${other}`);
    }
    expect(lost).toEqual([]);
  });
  it('looks words up however they are spelled', () => { expect(keyOf('selulares')).toBe(keyOf('celular')); expect(keyOf('refrijeradora')).toBe(keyOf('refrigerador')); });
});

describe('a typing mistake', () => {
  it('is counted by letters, and two swapped are one', () => { expect([apart('moto', 'moto', 2), apart('moto', 'mtoo', 2), apart('moto', 'mota', 2), apart('moto', 'casa', 2)]).toEqual([0, 1, 1, 3]); });
  it('is put right with the words of the ads first', () => {
    expect(meant('guitara', ['guitarra', 'cama'])).toBe('guitarra');
    expect(meant('refrigradora', [])).toBe('refrigeradora');
    // One that was only begun.
    expect(meant('monta', ['cama', 'montaña'])).toBe('montaña');
    // Short words, models and words that we know are left alone.
    expect([meant('pato', ['gato']), meant('a54x9', ['a54x8']), meant('nevera', ['ribera'])]).toEqual([undefined, undefined, undefined]);
  });
});

describe('step by step', () => {
  const shelf = ['cama usada', 'moto honda', 'moto yamaha'];
  const look = (query: string | undefined, last?: 'all' | 'respelled') => seek(query, {
    run: async (at, how) => shelf.filter((title) => !at || (how === 'all' ? isFor(at, { title }) : new RegExp(mainOf(at)!.any).test(title))),
    any: (found) => found.length > 0, words: async () => shelf.flatMap((title) => title.split(' ')), last,
  });
  it('stops at the first step that finds something', async () => {
    expect(await look(undefined)).toMatchObject({ found: shelf, step: 'all' });
    expect(await look('moto honda')).toMatchObject({ found: ['moto honda'], step: 'all' });
    expect(await look('moto hondda')).toMatchObject({ found: ['moto honda'], step: 'respelled', respelled: [{ from: 'hondda', to: 'honda' }] });
    expect(await look('moto suzuki')).toMatchObject({ found: ['moto honda', 'moto yamaha'], step: 'closest' });
  });
  it('goes no further than it is asked to', async () => { expect(await look('moto suzuki', 'respelled')).toMatchObject({ found: [], step: 'all' }); });
});
