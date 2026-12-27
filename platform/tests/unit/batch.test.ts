import { describe, expect, it, vi } from 'vitest';
import { batchWords } from '@/i18n/batch';
import { batchIn } from '@/server/domains/roxi/writing/batch';
import { talk } from '@/server/domains/roxi/writing/talk';
import { batchAt, numberOf, readBatch } from '@/ui/batch/link';
import { asMessage, sayBatch, sayNumber } from '@/ui/batch/say';
import { amountOf, needsOf, reachOf, type Batch } from '@/ui/batch/sum';

vi.mock('server-only', () => ({}));
const TAMALES: Batch = { what: 'nacatamales', makes: 20, want: 60, parts: [
  { name: 'masa', use: { value: 10, unit: 'lb' }, have: { value: 25, unit: 'lb' } }, { name: 'cerdo', use: { value: 5, unit: 'lb' }, have: { value: 8, unit: 'lb' } }, { name: 'sal', use: { value: 2, unit: 'tbsp' } },
] };
const es = batchWords('es');
const said = (text: string, before = '') => { const heard = batchIn(text, before); return heard?.how === 'plan' ? asMessage(sayBatch(heard.batch, es, 'es')).replaceAll('*', '') : heard?.how ?? null; };

describe('what comes out of what there is', () => {
  it('says how many, what runs out first, what is left and what was not counted', () => {
    const reach = reachOf(TAMALES)!;
    expect(reach.many).toBe(32);
    expect(reach.first.map(({ name }) => name)).toEqual(['cerdo']);
    expect(reach.each.map(({ alone }) => alone)).toEqual([50, 32]);
    expect(reach.unknown.map(({ name }) => name)).toEqual(['sal']);
    expect(amountOf(reach.each[0]!.left, 'lb', false)).toEqual({ value: 9, unit: 'lb' });
  });
  it('loses none to a rounding, and never promises one more', () => {
    const third = (have: number) => reachOf({ what: '', makes: 1, parts: [{ name: '', use: { value: 1 / 3, unit: 'lb' }, have: { value: have, unit: 'lb' } }] })!.many;
    expect([third(1), third(10), third(0.99)]).toEqual([3, 30, 2]);
    // Every whole job: as many times what it takes, as many come out.
    for (let use = 1; use <= 40; use += 1) for (const times of [1, 7, 33]) expect(reachOf({ what: '', makes: 12, parts: [{ name: '', use: { value: use / 8, unit: 'oz' }, have: { value: (use * times) / 8, unit: 'oz' } }] })!.many).toBe(12 * times);
  });
  it('turns ounces into pounds, and dozens into units', () => {
    expect(reachOf({ what: 'tortillas', makes: 1, parts: [{ name: 'masa', use: { value: 4, unit: 'oz' }, have: { value: 10, unit: 'lb' } }] })!.many).toBe(40);
    expect(reachOf({ what: '', makes: 1, parts: [{ name: 'huevos', use: { value: 3, unit: 'one' }, have: { value: 2.5, unit: 'dozen' } }] })!.many).toBe(10);
    expect(reachOf({ what: '', makes: 1, parts: [{ name: '', use: { value: 1, unit: 'lb' }, have: { value: 1, unit: 'qq' } }] })!.many).toBe(100);
  });
  it('says what is missing, never short', () => {
    expect(needsOf(TAMALES, 60).map(({ missing, part }) => amountOf(missing, part.use.unit, true))).toEqual([{ value: 5, unit: 'lb' }, { value: 7, unit: 'lb' }, { value: 6, unit: 'tbsp' }]);
    expect(amountOf(453.6 * 2.1, 'lb', true)).toEqual({ value: 2.25, unit: 'lb' });
    expect(amountOf(453.6 * 2.1, 'lb', false)).toEqual({ value: 2, unit: 'lb' });
    // Nobody buys 800 ounces.
    expect(amountOf(800 * 28.349523125, 'oz', true)).toEqual({ value: 50, unit: 'lb' });
  });
});

describe('how it is said', () => {
  it('in a message for whoever goes to buy', () => {
    expect(asMessage(sayBatch(TAMALES, es, 'es'))).toBe('*Te alcanza para 32 nacatamales*\nLo primero que se acaba: cerdo.\n*Para 60 nacatamales te falta:*\n• 5 libras de masa\n• 7 libras de cerdo\n• 6 cucharadas de sal');
  });
  it('when there is enough, when there is for none, and for one', () => {
    expect(sayBatch({ ...TAMALES, want: 30, parts: TAMALES.parts.slice(0, 2) }, es, 'es').enough).toBe('Para 30 nacatamales ya tienes todo.');
    const few = (value: number) => sayBatch({ what: 'pasteles', makes: 1, parts: [{ name: 'huevos', use: { value: 4, unit: 'one' }, have: { value, unit: 'one' } }] }, es, 'es').reach;
    expect([few(3), few(5)]).toEqual(['No te alcanza ni para uno', 'Te alcanza para uno solo']);
  });
  it('with quarters as they are written on a bag', () => { expect([0.25, 2.5, 12.75, 3, 1500].map((value) => sayNumber(value, 'es-NI'))).toEqual(['¼', '2½', '12¾', '3', '1,500']); });
});

describe('the link', () => {
  it('opens the same sum', () => {
    expect(readBatch(batchAt(TAMALES).split('#')[1]!)).toEqual(TAMALES);
  });
  it('carries no telephone, no address and nothing that is no amount', () => {
    const link = decodeURIComponent(batchAt({ ...TAMALES, what: 'tamales 8888 0000', parts: [{ name: 'masa www.estafa.com +505 8888-0000', use: { value: 1, unit: 'lb' } }] }).replaceAll('+', ' '));
    expect(link).not.toMatch(/8888|\.com|0000/);
    expect(readBatch('#da=20&lleva=masa*10lb*3cup')!.parts[0]).toEqual({ name: 'masa', use: { value: 10, unit: 'lb' } });
    for (const bad of ['', '#da=0&lleva=masa*1lb', '#da=20', '#da=20&lleva=masa*1constructor', '#da=20&lleva=masa*-1lb', '#da=1e9&lleva=masa*1lb']) expect(readBatch(bad), bad).toBeNull();
  });
  it('reads an amount as kitchens write it', () => { expect(['1/2', '1 1/2', '2,5', '.5', '10'].map(numberOf)).toEqual([0.5, 1.5, 2.5, 0.5, 10]); for (const bad of ['', '0', '1/0', 'x', '-1', '1.2.3']) expect(numberOf(bad)).toBeNaN(); });
});

describe('Roxi hears it', () => {
  it.each([
    ['para 20 nacatamales uso 10 libras de masa y 5 de cerdo; tengo 25 de masa y 8 de cerdo', 'Te alcanza para 32 nacatamales\nLo primero que se acaba: cerdo.'],
    ['uso 4 onzas de masa por tortilla y tengo 10 libras, ¿cuántas me salen?', 'Te alcanza para 40 tortillas'],
    ['con una libra de queso hago 8 quesillos, cuántos hago con 5 libras', 'Te alcanza para 40 quesillos'],
    ['cuántas tortillas salen de 10 libras de masa si cada una lleva 2 onzas', 'Te alcanza para 80 tortillas'],
    ['con media libra de café me salen 20 tazas, cuántas salen con 3 libras', 'Te alcanza para 120 tazas'],
    ['cada pulsera lleva 30 cuentas y 1 broche, tengo 400 cuentas y 10 broches, cuántas hago', 'Te alcanza para 10 pulseras\nLo primero que se acaba: broches.'],
    ['la receta para 12 lleva 3 libras de harina de maíz y 6 huevos, quiero hacer 50', 'Para 50 necesitas:\n• 12½ libras de harina de maíz\n• 25 huevos'],
    ['la receta es para 4 y lleva 2 tazas de arroz, somos 12', 'Para 12 necesitas:\n• 6 tazas de arroz'],
    ['para hacer 100 nacatamales cuánta masa necesito si para 20 uso 10 libras', 'Para 100 nacatamales necesitas:\n• 50 libras de masa'],
    ['para un galón de fresco uso 2 libras de azúcar, cuánta azúcar necesito para 5 galones', 'Para 5 galones necesitas:\n• 10 libras de azúcar'],
    ['un pastel lleva 3 huevos y 2 tazas de harina, me encargaron 6 pasteles', 'Para 6 pasteles necesitas:\n• 18 huevos\n• 12 tazas de harina'],
    ['uso 10 libras de masa y 5 de cerdo para 20 nacatamales, quiero hacer 100', 'Para 100 nacatamales necesitas:\n• 50 libras de masa\n• 25 libras de cerdo'],
    ['uso 1/2 libra de queso para 4 quesillos y tengo 2½ libras, cuántos salen', 'Te alcanza para 20 quesillos'],
    ['uso 1 1/2 taza de azúcar para 10 panes y tengo 7 ½ tazas, cuántos salen', 'Te alcanza para 50 panes'],
    ['para 8 personas uso 1 pollo de 4 libras, somos 20', 'Para 20 personas necesitas:\n• 3 pollos'],
    ['cada hijo lleva 2 mudas y tengo 3 hijos, cuánto ocupo', 'Para 3 hijos necesitas:\n• 6 mudas'],
    ['cada persona lleva 2 tacos, somos 30', 'Para 30 personas necesitas:\n• 60 tacos'],
    ['how many pies can I make if one takes 2 cups of flour and I have 11 cups', 'Te alcanza para 5 pies'],
  ])('%s', (text, answer) => { expect(said(text)).toBe(answer); });
  it('asks what it takes, and puts both together', () => {
    const [first, second] = ['cuántos nacatamales me salen con 10 libras de masa', 'para 20 uso 5 libras'];
    expect(batchIn(first)).toEqual({ how: 'ask', said: first });
    const about = { locale: 'es' as const, today: new Date('2026-12-27T15:00:00Z'), place: 'web' as const };
    expect(talk([first], about)).toMatchObject({ do: 'batch', how: 'ask' });
    expect(talk([first, second], about)).toMatchObject({ do: 'batch', how: 'plan', batch: { what: 'nacatamales', makes: 20 } });
  });
  it.each([
    'gasto 350 en ingredientes y me salen 20 porciones', 'tengo huevos y frijoles, qué hago', 'vendo 20 nacatamales a 80 córdobas', 'tengo 5 libras de queso para vender', 'hoy vendí 12 tortillas y gasté 3 libras de masa',
    'recuérdame comprar 5 libras de masa y 2 de cerdo para 20 nacatamales', 'apunta 5 libras de queso en mi lista', 'cuántos litros salen de un galón', 'cuántas pastillas tomo si uso 2 por día y tengo 20', 'tengo 2 hijos y uso lentes, cuántos años tengo',
    'un bus lleva 40 personas y somos 120', 'cada mesa lleva 8 personas, somos 120', 'una señora lleva 3 horas esperando y hay 2 cajas, cuántas salen', 'mi hijo lleva 3 días con fiebre y tengo 2 hijos más',
    'hay 3 rutas y cada una lleva 50 pasajeros, cuántos salen', 'para 5 personas uso el bus 110, cuánto pago', 'me alcanza para 3 meses?', 'el constructor lleva 3 días y tengo 2 cuartos', 'cuántas horas hago si salgo a las 5', 'para 2 personas cuánto arroz uso', '',
  ])('leaves alone: %s', (text) => { expect(batchIn(text)).toBeNull(); });
});
