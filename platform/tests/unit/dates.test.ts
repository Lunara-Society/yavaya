import { describe, expect, it } from 'vitest';
import { daysTo, morningAfter, nextNotice, noticesLeft } from '@/server/domains/roxi/expiry';
import { expiryIn, isEvent, saidBack, wentIn } from '@/server/domains/roxi/writing/dates';
import { talk } from '@/server/domains/roxi/writing/talk';

const today = new Date('2026-12-25T00:00:00Z');
const HOME = 'America/Managua';
const about = { locale: 'es' as const, today, place: 'web' as const };

describe('what runs out', () => {
  it.each([
    ['mi licencia se vence el 3 de marzo', 'tu licencia', '2027-03-03'],
    ['Mi cédula se me vence el 15 de enero de 2028', 'tu cédula', '2028-01-15'],
    ['se me vence el pasaporte el 2 de mayo', 'el pasaporte', '2027-05-02'],
    ['acordate que mi cédula se vence el 30/06/2027', 'tu cédula', '2027-06-30'],
    ['el seguro de la moto vence el 10 de febrero', 'el seguro de la moto', '2027-02-10'],
    ['el pasaporte de mi hija caduca el 1 de abril de 2027', 'el pasaporte de tu hija', '2027-04-01'],
    ['recordame el 1 de marzo que mi cédula se vence el 30 de abril', 'tu cédula', '2027-04-30'],
    ['la garantía de la refri se vence en 3 meses', 'la garantía de la refri', '2027-03-25'],
    ['la leche se vence el lunes', 'la leche', '2026-12-28'],
    ['my passport expires on March 3 2027', 'your passport', '2027-03-03'],
  ])('reads "%s"', (text, what, day) => expect(expiryIn(text, today)).toMatchObject({ how: 'says', what, day }));
  it('knows when they said only the month', () => {
    expect(expiryIn('mi licencia se vence en marzo de 2028', today)).toEqual({ how: 'says', what: 'tu licencia', day: '2028-03-01', month: true });
    expect(expiryIn('la tarjeta vence 05/2027', today)).toMatchObject({ day: '2027-05-01', month: true });
    expect(expiryIn('mi licencia se vence el 1 de marzo', today)).not.toHaveProperty('month');
  });
  it('knows more than one', () => expect(expiryIn('mis placas se vencen el 5 de julio', today)).toMatchObject({ what: 'tus placas', many: true }));
  it('knows that they ask', () => {
    expect(expiryIn('¿cuándo se me vence la cédula?', today)).toMatchObject({ how: 'when', what: 'la cédula' });
    expect(expiryIn('¿cuánto falta para que se venza mi licencia?', today)).toMatchObject({ how: 'when', what: 'tu licencia' });
    expect(expiryIn('¿qué papeles se me vencen?', today)).toEqual({ how: 'list' });
  });
  it.each(['¿qué hago si se me vence la cédula?', 'se me venció la cédula', 'me vence el sueño', '¿cuánto cuesta renovar la licencia que se vence en marzo?', 'Juan me debe 500 y vence el viernes', 'el amor todo lo vence', 'quiero vender una licuadora'])('leaves "%s" to whoever knows', (text) => expect(expiryIn(text, today)).toBeNull());
  it('says back what is typed on the page', () => {
    expect(saidBack('Mi licencia')).toEqual({ what: 'tu licencia' });
    expect(saidBack('Mis placas')).toEqual({ what: 'tus placas', many: true });
    expect(saidBack('Licencia')).toEqual({ what: 'Licencia' });
  });
});

describe('in the conversation', () => {
  it('says it back, waits for the yes, and takes another date before it', () => {
    expect(talk(['mi licencia se vence el 3 de marzo'], about)).toMatchObject({ do: 'expires', sure: false });
    expect(talk(['mi licencia se vence el 3 de marzo', 'sí'], about)).toMatchObject({ do: 'expires', sure: true, order: { day: '2027-03-03' } });
    expect(talk(['mi licencia se vence el 3 de marzo', 'no, el 13 de marzo'], about)).toMatchObject({ do: 'expires', sure: false, order: { what: 'tu licencia', day: '2027-03-13' } });
    expect(talk(['mi licencia se vence el 3 de marzo', 'no'], about)).toMatchObject({ do: 'words', key: 'ok' });
  });
  it('asks for the day, and lets go of it', () => {
    expect(talk(['se me va a vencer la licencia'], about)).toMatchObject({ do: 'ask_expires', again: false });
    expect(talk(['se me va a vencer la licencia', 'el 3 de marzo'], about)).toMatchObject({ do: 'expires', order: { what: 'la licencia', day: '2027-03-03' } });
    expect(talk(['se me va a vencer la licencia', 'no me acuerdo'], about)).toMatchObject({ do: 'ask_expires', again: true });
    expect(talk(['se me va a vencer la licencia', '¿cuánto me toca de aguinaldo si gano 9000?'], about)).toMatchObject({ sum: 'year_end_pay' });
  });
  it('leaves reminders as they were', () => {
    expect(talk(['recordame pagar la luz el 5 de enero'], about)).toMatchObject({ do: 'remind', day: '2027-01-05' });
    expect(talk(['¿qué hago si se me vence la cédula?'], about)).toMatchObject({ do: 'ask_country', id: 'papers_id' });
  });
});

describe('the notices', () => {
  const now = new Date('2026-12-25T18:00:00Z');
  it('are two months and a week before, in the morning of where they live', () => {
    expect(noticesLeft('2027-06-01', now, HOME)).toEqual([60, 7]);
    expect(nextNotice('2027-06-01', now, HOME)?.toISOString()).toBe('2027-04-02T15:00:00.000Z');
  });
  it('are the ones that still fit', () => {
    expect(noticesLeft('2027-01-20', now, HOME)).toEqual([7, 1]);
    expect(noticesLeft('2026-12-27', now, HOME)).toEqual([1]);
    expect(nextNotice('2026-12-26', now, HOME)).toBeNull();
  });
  it('count the days on their calendar', () => {
    expect(daysTo('2026-12-25', new Date('2026-12-26T03:00:00Z'), HOME)).toBe(0);
    expect(daysTo('2026-12-24', now, HOME)).toBe(-1);
    expect(morningAfter('2026-12-31', HOME)?.toISOString()).toBe('2027-01-01T16:00:00.000Z');
  });
});

describe('how it went', () => {
  it.each(['Entrevista en el hotel', 'cita con el doctor a las 9', 'ir al examen de manejo', 'tener la reunión de la escuela'])('is asked after "%s"', (title) => expect(isEvent(title)).toBe(true));
  it.each(['Tomar agua', 'comprar el regalo de la boda', 'llamar para la cita', 'pagar la luz', 'regar las plantas'])('and not after "%s"', (title) => expect(isEvent(title)).toBe(false));
  it('is understood when she had asked, and only then for a word', () => {
    expect(wentIn('bien, gracias', true)).toBe('well');
    expect(wentIn('bien, gracias', false)).toBeNull();
    expect(wentIn('no muy bien', true)).toBe('badly');
    expect(wentIn('más o menos', true)).toBe('so');
    expect(wentIn('me fue mal', false)).toBe('badly');
    expect(wentIn('no me fue bien', false)).toBe('badly');
    expect(wentIn('gané 500 hoy', true)).toBeNull();
  });
  it('is only about the first thing that they write', () => {
    expect(talk(['bien, me trataron bien'], { ...about, went: 'entrevista' })).toMatchObject({ do: 'went', how: 'well' });
    expect(talk(['bien'], about)).not.toMatchObject({ do: 'went' });
    expect(talk(['me despidieron y me fue mal, ganaba 9000 en Nicaragua desde 2021'], about)).not.toMatchObject({ do: 'went' });
    expect(talk(['¿cuánto me toca de aguinaldo si gano 9000?'], { ...about, went: 'entrevista' })).toMatchObject({ sum: 'year_end_pay' });
  });
});
