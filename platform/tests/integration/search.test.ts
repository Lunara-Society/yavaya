import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { closeDb, db } from '@/server/db/client';
import { boardPosts, locations, mercaditoListings, users } from '@/server/db/schema';
import { register } from '@/server/domains/identity/service';
import { browseListings, marketWords } from '@/server/domains/mercadito/service';
import { listBoardPosts } from '@/server/domains/boards/service';
import { isFor } from '@/server/search/fit';
import { localCoin } from '@/server/search/shelf';
import { seek } from '@/server/search/seek';
import { understand } from '@/server/search/understand';
import { resetTransactionalData } from '../helpers/database';

const context = { networkHash: null, addressHash: 'search-test', deviceFingerprint: null, userAgent: 'vitest' };
const [MANAGUA, MASAYA] = ['ca.ni.mn.managua', 'ca.ni.ms.masaya'];
let seller: string;
const places = new Map<string, { id: string; name: string }>();

type Listing = { title: string; description: string; price: number; currency?: string; condition?: string; at?: string };
/** What is for sale in this market. */
const MARKET: Readonly<Record<string, Listing>> = {
  fridge: { title: 'Refrigeradora Mabe', description: 'De dos puertas, enfría muy bien.', price: 4_500, condition: 'used' },
  newFridge: { title: 'Nevera nueva', description: 'En su caja, con garantía.', price: 12_000, condition: 'new' },
  misspelled: { title: 'Labadora wirpul', description: 'Selular al contacto. Funsiona perfecto', price: 6_000, condition: 'used' },
  bike: { title: 'Motocicleta Honda 125cc', description: 'Papeles al día, llantas nuevas.', price: 1_200, currency: 'USD', condition: 'like_new', at: MASAYA },
  saw: { title: 'Motosierra Stihl', description: 'Para cortar leña.', price: 5_000, condition: 'used' },
  redBike: { title: 'Moto roja Yamaha', description: 'Del 2018.', price: 40_000, condition: 'used' },
  phone: { title: 'Celular Samsung A54 de 128 GB', description: 'Sin golpes.', price: 7_000, condition: 'like_new' },
  bed: { title: 'Camas de madera', description: 'Matrimonial y una unipersonal.', price: 3_000, condition: 'used' },
  shrimp: { title: 'Camarones frescos', description: 'Por libra, unas cinco libras.', price: 180, condition: 'not_applicable' },
  nails: { title: 'Uñas acrílicas', description: 'A domicilio.', price: 400, condition: 'not_applicable' },
};
const ids = new Map<string, string>();

beforeEach(async () => {
  await resetTransactionalData();
  for (const code of [MANAGUA, MASAYA]) { const [place] = await db().select({ id: locations.id, name: locations.name }).from(locations).where(eq(locations.code, code)); places.set(code, place!); }
  ({ userId: seller } = await register(db(), { email: `s-${crypto.randomUUID()}@example.com`, password: 'a-sufficiently-long-passphrase', displayName: 'Vende', locale: 'es', acceptedTerms: true }, context));
  await db().update(users).set({ status: 'active' }).where(eq(users.id, seller));
  let minute = 0;
  for (const [key, one] of Object.entries(MARKET)) {
    const id = crypto.randomUUID();
    ids.set(id, key);
    minute += 1;
    await db().insert(mercaditoListings).values({ id, sellerUserId: seller, title: one.title, description: one.description, priceMinor: one.price * 100, currencyCode: one.currency ?? 'NIO', category: 'sports', condition: one.condition ?? 'used', locationId: places.get(one.at ?? MANAGUA)!.id, publishedAt: new Date(Date.now() - minute * 60_000) } as typeof mercaditoListings.$inferInsert);
  }
});
afterAll(async () => { await closeDb(); });

const keys = (items: ReadonlyArray<{ id: string }>) => items.map(({ id }) => ids.get(id)!);
const find = async (query: string, placeCode?: string) => keys((await browseListings(db(), { locale: 'es', query, placeCode })).items);
const search = async (query: string) => {
  const { found, ...sought } = await seek(query, { run: (look, how) => browseListings(db(), { locale: 'es', look, how }), any: ({ items }) => items.length > 0, words: () => marketWords(db()) });
  return { found: keys(found.items), step: sought.step, respelled: sought.respelled };
};

describe('the market, asked as people ask', () => {
  it.each([
    ['refri', ['fridge', 'newFridge']],
    ['fridge', ['fridge', 'newFridge']],
    ['busco una refri que no sea usada', ['newFridge']],
    ['refri usada', ['fridge']],
    ['refri hasta 5 mil córdobas', ['fridge']],
    ['refri de 10,000 a 15,000 córdobas', ['newFridge']],
    ['lavadora', ['misspelled']],
    ['moto', ['redBike', 'bike']],
    ['moto que no sea roja', ['bike']],
    ['moto -yamaha', ['bike']],
    ['moto menos de 1500 dólares', ['bike']],
    ['moto en masaya', ['bike']],
    ['moto 125 cc', ['bike']],
    ['moto del 2015 al 2020', ['redBike']],
    ['celular a54', ['phone']],
    ['celular a53', []],
    ['cel 128gb', ['phone']],
    ['cama', ['bed']],
    ['uñas', ['nails']],
    ['%', []],
  ])('finds what fits "%s"', async (query, expected) => { expect(await find(query)).toEqual(expected); });

  it('says the same of one listing in JavaScript as the database does of all', async () => {
    const queries = ['refri', 'fridge', 'refri que no sea usada', 'refri usada', 'refri hasta 5 mil córdobas', 'moto', 'moto que no sea roja', 'moto menos de 1500 dólares', 'moto en masaya', 'moto 125 cc', 'celular a54', 'cama', 'uñas', 'nueva', 'sin golpes', 'masaya', 'lavadora', 'leña', 'unas', 'algo hasta 500', 'moto del 2015 al 2020'];
    for (const query of queries) {
      const alone = Object.entries(MARKET).filter(([, one]) => isFor(understand(query), { title: one.title, text: one.description, place: `${places.get(one.at ?? MANAGUA)!.name} Nicaragua`, priceMinor: one.price * 100, currency: one.currency ?? 'NIO', condition: one.condition })).map(([key]) => key);
      expect((await find(query)).sort(), query).toEqual(alone.sort());
    }
  });

  it('takes a number without a currency for the money of the place', async () => {
    expect(await localCoin(db(), MASAYA)).toBe('NIO');
    expect(await localCoin(db(), 'ca')).toBeUndefined();
    // 1,200 dollars are not "up to 5,000" where people pay in córdobas.
    expect(await find('hasta 5000', 'ca.ni')).not.toContain('bike');
    expect(await find('hasta 5000')).toContain('bike');
  });

  it('puts what the title says first, and the cheapest when that is what they ask', async () => {
    expect((await find('madera'))[0]).toBe('bed');
    expect(await find('refri barata')).toEqual(['fridge', 'newFridge']);
    const cheap = await find('barato');
    expect(cheap[0]).toBe('shrimp');
    // Two currencies are never put in one line of prices.
    expect(cheap.at(-1)).toBe('bike');
  });
});

describe('when nothing fits', () => {
  it('puts a typing mistake right, and says so', async () => {
    expect(await search('refrigradora')).toEqual({ found: ['fridge', 'newFridge'], step: 'respelled', respelled: [{ from: 'refrigradora', to: 'refrigeradora' }] });
    expect(await search('motosiera')).toMatchObject({ found: ['saw'], step: 'respelled', respelled: [{ from: 'motosiera', to: 'motosierra' }] });
  });
  it('looks at any price, and says so', async () => { expect(await search('refri hasta 1000 córdobas')).toMatchObject({ found: ['fridge', 'newFridge'], step: 'any_price' }); });
  it('shows the closest, of that same thing, and says so', async () => {
    expect(await search('moto suzuki')).toMatchObject({ found: expect.arrayContaining(['bike', 'redBike']), step: 'closest' });
    expect((await search('lavadora roja')).found).toEqual(['misspelled']);
    expect(await search('moto honda roja 125cc')).toMatchObject({ found: ['bike', 'redBike'], step: 'closest' });
  });
  it('shows nothing when there is nothing like it', async () => { expect(await search('tractor')).toMatchObject({ found: [], step: 'all' }); });
  it('never gives another model for the one that was asked', async () => { expect((await search('a53')).found).toEqual([]); });
});

describe('the district boards', () => {
  it('are searched in the same way, but for their prices', async () => {
    await db().insert(boardPosts).values([
      { authorUserId: seller, district: 'hogar', subdistrict: 'rentals', kind: 'offer', title: 'Alquilo habitación', body: 'Con baño propio, sin fiador ni depósito.', priceText: '100 dólares', locationId: places.get(MASAYA)!.id, expiresAt: new Date(Date.now() + 86_400_000) },
      { authorUserId: seller, district: 'hogar', subdistrict: 'rentals', kind: 'offer', title: 'Casa de dos pisos', body: 'Para familia.', priceText: null, locationId: places.get(MANAGUA)!.id, expiresAt: new Date(Date.now() + 86_400_000) },
    ]);
    const titles = async (query: string) => (await listBoardPosts(db(), { district: 'hogar', query, locale: 'es' })).items.map(({ title }) => title);
    expect(await titles('cuarto en renta en masaya')).toEqual(['Alquilo habitación']);
    expect(await titles('cuarto sin deposito')).toEqual(['Alquilo habitación']);
    expect(await titles('room for rent under 50 dollars')).toEqual(['Alquilo habitación']);
    expect(await titles('casa')).toEqual(['Casa de dos pisos']);
  });
});
