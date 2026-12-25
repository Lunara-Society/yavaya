import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { SHIELD_RULES } from '@/config/business-rules';
import { writingWords } from '@/i18n/writing';
import { closeDb, db } from '@/server/db/client';
import { shieldMessages, shieldPeople } from '@/server/db/schema';
import { around, bring, enough, shieldUpkeep, type Told } from '@/server/domains/roxi/shield';
import { answer } from '@/server/domains/roxi/writing/answer';
import { check } from '@/server/domains/roxi/writing/scam';
import { HONEST } from '../fixtures/scam-messages';

/** "El escudo de todos" (docs/roxi/SHIELD.md). */
const NOW = new Date('2026-12-26T16:00:00Z');
const days = (n: number) => new Date(NOW.getTime() + n * 86_400_000);
const { scam } = writingWords('es');
/** One of those that scam.ts does not see through. */
const NEW_TRICK = 'Buenas noches vecina, le escribo de parte del comité del barrio para confirmar la lista de la canasta navideña de su familia';
const PARCEL = 'Su paquete está retenido en la aduana. Debe pagar los impuestos en https://envios-seguros.top/pago para recibirlo';
const PLENTY = SHIELD_RULES.mostOthers;

const show = (person: string, message = NEW_TRICK, told?: Told, now = NOW) => bring(db(), { message, checked: check(message), person, ...(told ? { told } : {}) }, now);
const many = async (count: number, message = NEW_TRICK, told?: Told, now = NOW, from = 'p') => { for (let i = 0; i < count; i += 1) await show(`network:${from}${i}`, message, told, now); };
const says = async (message: string, person = 'network:last', more: string[] = []) => (await answer(db(), [`${scam.sent} «${message}»`, ...more].map((text) => ({ text })), { locale: 'es', today: new Date('2026-12-26T00:00:00Z'), place: 'web' }, { locale: 'es', place: 'web', now: NOW, timeZone: 'America/Managua' }, { network: person })).reply;

beforeEach(async () => { await db().delete(shieldMessages); });
afterAll(closeDb);

describe('the same message in several hands', () => {
  it('is told to the next one, and not before there are enough', async () => {
    await show('network:p0');
    const from = enough((await db().select().from(shieldMessages))[0]!.id);
    expect(from).toBeGreaterThanOrEqual(SHIELD_RULES.fewestOthers);
    expect(from).toBeLessThanOrEqual(SHIELD_RULES.mostOthers);
    for (let i = 1; i < from; i += 1) expect(await show(`network:p${i}`)).toBeNull();
    expect(await show('network:next')).toEqual({ people: 'some' });
    expect(await db().select().from(shieldMessages)).toHaveLength(1);
  });

  it('is known with another name, another amount and another greeting', async () => {
    await many(PLENTY);
    expect(await show('network:next', `Hola qué tal. ${NEW_TRICK.toUpperCase()}. Bendiciones`)).toEqual({ people: 'some' });
    expect(await show('network:next', 'Buenas noches vecina, le recuerdo que mañana es la reunión de padres a las cuatro en la escuela del barrio')).toBeNull();
  });

  it('is known by where its link leads, unless it leads to a place of everybody', async () => {
    await many(PLENTY, 'Entre aquí https://envios-seguros.top/a ya');
    expect(await show('network:next', 'Mire esta promoción tan buena que encontré para usted y su familia: envios-seguros.top/oferta')).toEqual({ people: 'some' });
    await many(PLENTY, 'Mira https://www.facebook.com/algo ya');
    expect(await show('network:next', 'Este es el video de la fiesta de quince de mi hija, para que lo vean todos: facebook.com/fiesta')).toBeNull();
  });

  it('counts each person once, however many times they bring it', async () => {
    for (let i = 0; i < 12; i += 1) await show('network:same');
    expect(await show('network:next')).toBeNull();
    expect(await db().select().from(shieldPeople)).toHaveLength(2);
  });

  it('says that they are many when they are, and what it asked them for', async () => {
    await many(SHIELD_RULES.many);
    expect(await show('network:next')).toEqual({ people: 'many' });
    await many(SHIELD_RULES.sayWhatItAsks, NEW_TRICK, 'money');
    expect(await show('network:next')).toEqual({ people: 'many', asks: 'money' });
    await many(SHIELD_RULES.sayWhatItAsks, NEW_TRICK, 'code');
    expect(await show('network:next')).toEqual({ people: 'many', asks: 'code' });
  });

  it('keeps nothing that can be read, and nothing that joins two messages of the same person', async () => {
    await show('network:ana'); await show('network:ana', PARCEL);
    const [messages, people] = [await db().select().from(shieldMessages), await db().select().from(shieldPeople)];
    const kept = JSON.stringify([messages, people]);
    for (const word of ['vecina', 'canasta', 'paquete', 'envios', 'ana', 'network']) expect(kept).not.toContain(word);
    expect(new Set(people.map(({ who }) => who)).size).toBe(2);
  });

  it('a code of their own is not kept', async () => {
    const own = 'Tu código de verificación de WhatsApp es 482-193. No lo compartas con nadie, por favor, gracias';
    expect(check(own).level).toBe('yours');
    await show('network:ana', own);
    expect(await db().select().from(shieldMessages)).toEqual([]);
  });

  it('is forgotten after a month', async () => {
    await many(PLENTY, NEW_TRICK, undefined, days(-SHIELD_RULES.keepDays - 1));
    expect(await show('network:next')).toBeNull();
    await shieldUpkeep(db(), NOW);
    expect(await db().select().from(shieldPeople)).toHaveLength(1);
    await shieldUpkeep(db(), days(SHIELD_RULES.keepDays + 1));
    expect([await db().select().from(shieldPeople), await db().select().from(shieldMessages)]).toEqual([[], []]);
  });
});

describe('what she says of it', () => {
  it('alone, that she sees no sign; with the others, that they got it too', async () => {
    expect((await says(NEW_TRICK)).lines).toEqual([...scam.says.none]);
    await many(PLENTY);
    const said = await says(NEW_TRICK);
    expect(said.lines).toEqual([...scam.says.none, scam.crowd.some]);
    expect(said.tone).toBeUndefined();
    expect(said.asks).toBe(scam.question);
  });

  it('warns of a trick that she did not know, because the others were asked for money or for a code', async () => {
    await many(PLENTY); await many(2, NEW_TRICK, 'money');
    expect(await says(NEW_TRICK)).toMatchObject({ tone: 'care', lines: [scam.says.careful[0], `${scam.crowd.some} ${scam.crowd.money}`] });
    await many(2, NEW_TRICK, 'code');
    expect(await says(NEW_TRICK)).toMatchObject({ tone: 'stop', lines: [...scam.says.stop, `${scam.crowd.some} ${scam.crowd.code}`] });
  });

  it('learns what it asks for from what they press', async () => {
    await says(NEW_TRICK, 'network:ana', [scam.told.money]);
    expect((await db().select().from(shieldPeople)).map(({ told }) => told)).toEqual(['money']);
  });
});

describe('what goes around this week', () => {
  it('is told by kinds, when it is often and in several hands', async () => {
    expect(await around(db(), NOW)).toEqual([]);
    await many(SHIELD_RULES.fewestAround, PARCEL);
    expect(await around(db(), NOW)).toEqual(['parcel']);
    expect(await around(db(), days(SHIELD_RULES.recentDays + 1))).toEqual([]);
  });

  it('is not what a single person brings, however much', async () => {
    for (const message of HONEST) await show('network:same', `${message} Su paquete está en la aduana`);
    expect((await db().select().from(shieldMessages)).length).toBeGreaterThan(8);
    expect(await around(db(), NOW)).toEqual([]);
  });
});
