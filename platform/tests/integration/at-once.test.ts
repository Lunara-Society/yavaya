import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { eq, sql } from 'drizzle-orm';
import { createTranslator } from '@/i18n';
import { closeDb, db } from '@/server/db/client';
import { boardPosts, locations, mercaditoListings, users, workEmployers } from '@/server/db/schema';
import { answerAtOnce, countryOf, type AskedAtOnce } from '@/server/domains/discovery/at-once';
import { register } from '@/server/domains/identity/service';
import { createRequest, requestInputSchema } from '@/server/domains/services/service';
import { employerInputSchema, postInputSchema, publishPost, saveEmployer } from '@/server/domains/work/service';
import { resetTransactionalData } from '../helpers/database';

/**
 * The one box of the home page (docs/LOOK.md, "The box"): what it may say, to whom, and that it keeps nothing. Its words come
 * from what was there already, and each of those has its own tests; here is what is new in putting them together.
 */
const context = { networkHash: null, addressHash: 'at-once', deviceFingerprint: null, userAgent: 'vitest' };
const [MANAGUA, MASAYA] = ['ca.ni.mn.managua', 'ca.ni.ms.masaya'];
let [neighbour, asker, managua, masaya] = ['', '', '', ''];

async function person(name: string): Promise<string> {
  const { userId } = await register(db(), { email: `once-${crypto.randomUUID()}@example.com`, password: 'a-sufficiently-long-passphrase', displayName: name, locale: 'es', acceptedTerms: true }, context);
  await db().update(users).set({ status: 'active' }).where(eq(users.id, userId));
  return userId;
}
const at = async (code: string) => (await db().select({ id: locations.id }).from(locations).where(eq(locations.code, code)))[0]!.id;
const ask = (said: string, more: Partial<AskedAtOnce> = {}) => answerAtOnce(db(), { said, t: createTranslator('es'), locale: 'es', viewerId: null, place: null, country: 'ni', talk: true, now: new Date('2027-01-04T15:00:00Z'), timeZone: 'America/Managua', ...more });
const houses = (answer: Awaited<ReturnType<typeof ask>>) => answer.found.map(({ house }) => house);

beforeEach(async () => {
  await resetTransactionalData();
  [managua, masaya] = [await at(MANAGUA), await at(MASAYA)];
  [neighbour, asker] = [await person('Ana Lucía'), await person('Julio')];
  const listing = (title: string, description: string, locationId: string) => ({ id: crypto.randomUUID(), sellerUserId: neighbour, title, description, priceMinor: 250_000, currencyCode: 'NIO', category: 'sports', condition: 'used', locationId, publishedAt: new Date() }) as typeof mercaditoListings.$inferInsert;
  await db().insert(mercaditoListings).values([listing('Bicicleta montañesa', 'Rin 26, frenos nuevos.', masaya), listing('Refrigeradora Mabe', 'Enfría muy bien.', managua), listing('Refrigeradora Mabe', 'Enfría muy bien.', managua)]);
  await db().insert(boardPosts).values({ id: crypto.randomUUID(), district: 'hogar', subdistrict: 'rentals', kind: 'offer', authorUserId: neighbour, title: 'Casa de dos cuartos en alquiler', body: 'Con patio y agua todo el día.', locationId: managua, expiresAt: new Date(Date.now() + 864e5 * 30) } as typeof boardPosts.$inferInsert);
  await db().transaction((tx) => createRequest(tx, { requesterUserId: neighbour, input: requestInputSchema.parse({ category: 'home_repairs', title: 'Se me gotea el techo', body: 'Entra agua por el techo de la cocina. Necesito a alguien hoy.', locationId: managua, urgent: false, anonymous: false }) }));
});
afterAll(closeDb);

describe('the one box', () => {
  it('looks in every district at once, and says whose each thing is', async () => {
    const bicycle = await ask('bicicleta');
    expect(houses(bicycle)).toEqual(['mercadito']);
    expect(bicycle.found[0]).toMatchObject({ name: 'Mercadito', things: [{ title: 'Bicicleta montañesa' }] });
    expect(houses(await ask('casa de dos cuartos'))).toEqual(['hogar']);
  });

  it('forgives a word written as it sounds, and says so when it had to guess which word was meant', async () => {
    // "Vicicleta" sounds the same: to this search it is the same word, and there is nothing to explain.
    const heard = await ask('vicicleta');
    expect(houses(heard)).toEqual(['mercadito']);
    expect(heard.note).toBeUndefined();
    // With a letter missing it is a guess, and a guess is said.
    const guessed = await ask('refijeradora');
    expect(houses(guessed)).toEqual(['mercadito']);
    expect(guessed.note).toContain('refrigeradora');
  });

  it('shows the same thing once, however many times it was published', async () => {
    expect((await ask('refrigeradora')).found[0]!.things).toHaveLength(1);
  });

  it('looks first where they chose, and says so when it is from somewhere else', async () => {
    const place = { code: MANAGUA, name: 'Managua' };
    const near = await ask('refrigeradora', { place });
    expect(near.note).toBeUndefined();
    const far = await ask('bicicleta', { place });
    expect(far.found[0]!.things[0]!.detail).toContain('Masaya');
    expect(far.note).toContain('Managua');
  });

  it('does not invent: when nobody has it, that is what is said', async () => {
    const answer = await ask('zanfona');
    expect(answer.found).toEqual([]);
    expect(answer.none).toContain('zanfona');
    expect(answer.says).toBeUndefined();
  });

  it('shows what is asked for in Servicios to members only: it says what happens in somebody\'s house', async () => {
    expect(houses(await ask('gotea el techo'))).not.toContain('services');
    expect(houses(await ask('gotea el techo', { viewerId: asker }))).toContain('services');
  });

  it('puts nothing for sale beside somebody who may be in danger', async () => {
    for (const said of ['quiero morirme', 'huele a gas', 'mi esposo me pega']) {
      const answer = await ask(said);
      expect(answer.urgent, said).toBe(true);
      expect(answer.found, said).toEqual([]);
      expect([answer.door, answer.none, answer.guide], said).toEqual([undefined, undefined, undefined]);
      expect(answer.says!.lines.length, said).toBeGreaterThan(0);
    }
    // The numbers are the ones of the country they are in.
    expect((await ask('huele a gas')).says!.phones!.map(({ number }) => number)).toContain('115');
    expect((await ask('huele a gas', { country: 'sv' })).says!.phones!.map(({ number }) => number)).toContain('913');
  });

  it('opens the page that is for it', async () => {
    const doors: Array<[said: string, href: string]> = [
      ['plomero', '/services?cat=home_repairs'], ['pdf', '/fotos-a-pdf'], ['bus', '/bus'], ['qué bus tomo', '/bus'], ['mi perro se perdió', '/animals/lost'], ['quién arregla refris', '/services'], ['quiero adoptar un perro', '/animals'],
      ['comida a domicilio', '/yavayago'], ['¿dónde queda el centro de salud más cercano?', '/salud'], ['iglesia', '/sanctuary'], ['cómo publico', '/publicar'], ['borrar mi cuenta', '/account/delete'],
    ];
    for (const [said, href] of doors) {
      const answer = await ask(said);
      expect(answer.door?.href, said).toBe(href);
      expect(answer.door?.label, said).toBeTruthy();
      // Nobody is told that what they said about themselves "is not published".
      expect([answer.none, answer.note], said).toEqual([undefined, undefined]);
    }
    // Whoever writes only its name may want one: the door to who repairs it is for whoever says that it broke.
    expect((await ask('lavadora')).door).toBeUndefined();
  });

  it('answers a question, and never reads it as the name of something for sale', async () => {
    // There is a house with rooms in every search of these, and "cuánto" is one letter away from "cuarto".
    for (const said of ['cuánto cuesta el arroz', 'cuanto vale el arroz', 'cuánto cuesta una moto', 'cuánto me toca de aguinaldo', 'cuántos días de vacaciones tengo', 'qué hora es', 'qué día es hoy', 'cuánto es el 15% de 350', 'buenos días roxi', 'quién eres', 'qué puedes hacer', 'ayuda', 'gracias', 'aprender inglés', 'cuánto es un quintal', 'me siento solo']) {
      const answer = await ask(said);
      expect([answer.found, answer.note, answer.none], said).toEqual([[], undefined, undefined]);
      expect(Boolean(answer.says?.lines.length || answer.hers || answer.guide), said).toBe(true);
    }
  });

  it('looks for the thing that is in the sentence, and for no more than that', async () => {
    for (const said of ['¿dónde venden bicicletas?', 'quién vende una bicicleta', 'necesito una bicicleta', 'hay bicis']) expect((await ask(said)).found[0]?.things[0]?.title, said).toBe('Bicicleta montañesa');
    // What it costs, and the one that there is.
    const priced = await ask('cuánto cuesta una refri');
    expect(priced.found[0]?.things[0]?.title).toBe('Refrigeradora Mabe');
    expect(priced.says?.lines.length).toBeGreaterThan(0);
    expect(priced.guide).toBeUndefined();
    // Nobody has it: what is said, and what they can ask for, is the thing.
    const gas = await ask('dónde venden gas');
    expect(gas.none).toContain('«gas»');
    expect(gas.wanted).toBe('gas');
  });

  it('looks where they said: work at home is no house, and a house is no work', async () => {
    const home = await ask('trabajo en casa');
    expect(houses(home)).not.toContain('hogar');
    expect(home.door?.house).toBe('work');
    expect(houses(await ask('casa de dos cuartos'))).toEqual(['hogar']);
  });

  it('does not say of somebody\'s own story that nobody has published it', async () => {
    for (const said of ['me caí de la moto', 'va a llover', 'mi perro se perdió', 'clima', 'no tengo trabajo', 'estoy triste']) expect((await ask(said)).none, said).toBeUndefined();
  });

  it('shows the newest work to whoever looks for work, and says when it is not where they are or not what they do', async () => {
    const input = employerInputSchema.parse({ kind: 'business', name: 'Ferretería El Sol', registration: 'J0310000012345', about: 'Negocio familiar desde 1998. Contratamos a gente del barrio.', website: '', locationId: managua, whatsapp: '+505 8888 3333' });
    await db().transaction((tx) => saveEmployer(tx, { userId: neighbour, input }));
    await db().update(workEmployers).set({ status: 'approved' }).where(eq(workEmployers.userId, neighbour));
    const post = postInputSchema.parse({ kind: 'job', employment: 'full_time', field: 'sales', title: 'Ayudante de bodega', description: 'Cargar, ordenar y despachar en la ferretería, de lunes a sábado de ocho a cinco.', requirements: '', payText: 'C$9,000 al mes', companyName: 'Ferretería El Sol', locationId: managua, placeMode: 'onsite', whatsapp: '+505 8888 2222', noFeePromise: true });
    await db().transaction((tx) => publishPost(tx, { employerUserId: neighbour, input: post }));
    for (const said of ['busco trabajo', 'chamba', 'necesito trabajo', 'hay trabajo en managua']) {
      const answer = await ask(said);
      expect(answer.found[0]?.things[0]?.title, said).toBe('Ayudante de bodega');
      expect(answer.note, said).toBeUndefined();
      expect(answer.door?.href, said).toBe('/work');
    }
    const far = await ask('hay trabajo en masaya');
    expect(far.note).toContain('Masaya');
    expect(far.found[0]?.things).toHaveLength(1);
    expect((await ask('quiero trabajar de cajera')).note).toContain('«cajera»');
  });

  it('leaves for Roxi\'s own page what she does with them, and does none of it here', async () => {
    const tables = ['roxi_lists', 'shield_messages', 'shield_people', 'roxi_unsure'];
    const count = async () => Object.fromEntries(await Promise.all(tables.map(async (table) => { const there = (await db().execute(sql`select to_regclass(${table}) as it`)) as unknown as Array<{ it: string | null }>; if (!there[0]?.it) return [table, 0]; const [row] = (await db().execute(sql.raw(`select count(*)::int as n from ${table}`))) as unknown as Array<{ n: number }>; return [table, row!.n]; })));
    const before = await count();
    for (const said of ['agrega arroz a mi lista', 'hazme un recibo', 'recuérdame pagar la luz mañana']) expect((await ask(said, { viewerId: asker })).hers, said).toBe(true);
    // A suspicious message is read, and not counted: whoever is still writing has not reported anything.
    const scam = await ask('Felicidades, ganó 50000 córdobas. Mande su número de cuenta y el código que le llegó para cobrar el premio hoy mismo.');
    expect(scam.says?.tone).toBe('stop');
    expect(await count()).toEqual(before);
  });

  it('does not send people from Google Play\'s app to pages that do not exist there', async () => {
    for (const said of ['lista de compras', 'hazme un recibo', 'arroz', 'quién eres']) {
      const answer = await ask(said, { talk: false });
      expect([answer.says, answer.hers, answer.guide], said).toEqual([undefined, undefined, undefined]);
      expect(answer.door?.href ?? '', said).not.toMatch(/^\/roxi/);
    }
    // Nobody publishes that they look for "who are you".
    expect((await ask('quién eres', { talk: false })).wanted).toBeUndefined();
    // Whoever may be in danger has the telephones there too, and no way to a page that is not there.
    const gas = await ask('huele a gas', { talk: false });
    expect(gas.urgent).toBe(true);
    expect(gas.says!.phones!.length).toBeGreaterThan(0);
    expect(gas.says!.links.filter(({ href }) => href.startsWith('/roxi'))).toEqual([]);
  });

  it('takes the country from the place they chose, and only then from the clock of their telephone', () => {
    expect(countryOf('ca.sv.ss.san-salvador', 'America/Managua')).toBe('sv');
    expect(countryOf(null, 'America/Managua')).toBe('ni');
    expect(countryOf(null, 'Europe/Madrid')).toBeUndefined();
    expect(countryOf('ca', 'America/Guatemala')).toBe('gt');
  });
});
