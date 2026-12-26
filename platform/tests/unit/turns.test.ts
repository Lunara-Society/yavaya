import { describe, expect, it } from 'vitest';
import { howTheyWork, turnIn } from '@/server/domains/roxi/writing/turns';
import { talk } from '@/server/domains/roxi/writing/talk';
import { calendarFile } from '@/ui/turns/calendar';
import { fill, sayLength, sayMinutes } from '@/ui/turns/say';
import { clockOf, fits, gaps, isWeek, minutesOf, startsIn, type Span } from '@/ui/turns/times';

/** "Reserva tu turno" (docs/TURNS.md): the arithmetic of a day, the calendar, and how somebody says how they work. */
const STEP = { from: 15, to: 60 };

describe('what is free of a day', () => {
  it('is what is open and nobody has', () => {
    expect(gaps([[480, 720], [780, 1020]], [])).toEqual([[480, 720], [780, 1020]]);
    expect(gaps([[480, 720]], [[540, 580]])).toEqual([[480, 540], [580, 720]]);
    expect(gaps([[480, 720]], [[480, 540], [700, 760]])).toEqual([[540, 700]]);
    expect(gaps([[480, 720]], [[400, 800]])).toEqual([]);
    // Written in any order, and on top of each other.
    expect(gaps([[480, 720]], [[600, 660], [500, 620]])).toEqual([[480, 500], [660, 720]]);
  });
  it('is offered one after another, without useless holes', () => {
    expect(startsIn([[480, 600]], 40, STEP)).toEqual([480, 520, 560]);
    expect(startsIn([[480, 600]], 45, STEP)).toEqual([480, 525]);
    // Something long is offered every hour, and something very short every quarter.
    expect(startsIn([[480, 720]], 120, STEP)).toEqual([480, 540, 600]);
    expect(startsIn([[480, 530]], 5, STEP)).toEqual([480, 495, 510, 525]);
    expect(startsIn([[480, 510]], 40, STEP)).toEqual([]);
  });
  it('never offers what does not fit', () => {
    // A small world, all of it: every hour that is offered fits, and none of them touches what is taken.
    let seed = 7;
    const random = (most: number) => { seed = (seed * 48_271) % 2_147_483_647; return seed % most; };
    for (let i = 0; i < 2_000; i += 1) {
      const open: Span[] = [[480, 720], [780, 1080]];
      const busy = Array.from({ length: random(8) }, (): Span => { const from = 440 + random(640); return [from, from + 5 + random(120)]; });
      const long = 5 + random(180);
      const free = gaps(open, busy);
      for (const start of startsIn(free, long, STEP)) {
        expect(fits(free, start, long)).toBe(true);
        expect(open.some(([from, to]) => start >= from && start + long <= to)).toBe(true);
        expect(busy.some(([from, to]) => start < to && start + long > from)).toBe(false);
      }
    }
  });
  it('reads a clock and refuses what is no hour', () => {
    expect([minutesOf('8:05'), minutesOf('17:30'), minutesOf('24:00'), minutesOf('24:30'), minutesOf('25:00'), minutesOf('8')]).toEqual([485, 1050, 1440, null, null, null]);
    expect([clockOf(485), sayMinutes(485), sayMinutes(720), sayMinutes(0), sayMinutes(1290)]).toEqual(['08:05', '8:05 am', '12:00 pm', '12:00 am', '9:30 pm']);
    expect(isWeek([[], [[480, 720], [780, 1020]], [], [], [], [], []])).toBe(true);
    for (const wrong of [null, [], [[], [], [], [], [], []], [[[720, 480]], [], [], [], [], [], []], [[[480, 720], [700, 900]], [], [], [], [], [], []], [[[480, 1500]], [], [], [], [], [], []], [[['480', 720]], [], [], [], [], [], []]]) expect(isWeek(wrong)).toBe(false);
  });
  it('says how long, and puts names in their place', () => {
    const words = { minutes: '{n} min', hours: '{n} h', hoursMinutes: '{h} h {n} min' };
    expect([20, 60, 90].map((minutes) => sayLength(minutes, words))).toEqual(['20 min', '1 h', '1 h 30 min']);
    expect(fill('{who} a las {hour}', { who: 'Ana', hour: '3:00 pm' })).toBe('Ana a las 3:00 pm');
  });
});

describe('the calendar of the telephone', () => {
  const turn = { id: 'K7MTR4QX22', startsAt: new Date('2026-12-28T21:00:00Z'), endsAt: new Date('2026-12-28T21:40:00Z'), title: 'Corte; niño, con navaja', where: 'Barbería Don Chepe, de la gasolinera media cuadra al sur, frente a la pulpería de doña Mirna, Managua', url: 'https://yavaya.lat/turno/t/K7MTR4QX22', madeAt: new Date('2026-12-26T05:00:00Z') };
  it('takes it, with an alarm an hour before', () => {
    const lines = calendarFile(turn).split('\r\n');
    expect(lines).toEqual(expect.arrayContaining(['BEGIN:VCALENDAR', 'DTSTART:20261228T210000Z', 'DTEND:20261228T214000Z', 'TRIGGER:-PT1H', 'SUMMARY:Corte\\; niño\\, con navaja', 'END:VCALENDAR']));
    // RFC 5545: no line has more than 75 bytes, and what is cut goes on after a space.
    for (const line of lines) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    expect(calendarFile(turn).replaceAll('\r\n ', '')).toContain('frente a la pulpería de doña Mirna\\, Managua');
  });
  it('lets nobody write a line of their own', () => expect(calendarFile({ ...turn, title: 'Corte\r\nATTENDEE:mailto:x@example.com' })).not.toMatch(/^ATTENDEE/m));
});

const hours = (text: string) => howTheyWork(text).week?.map((day) => day.map(([from, to]) => `${clockOf(from)}-${clockOf(to)}`).join('+')) ?? null;
const [SHUT, FULL] = ['', '08:00-17:00'];
describe('how somebody says how they work', () => {
  it.each([
    ['De lunes a viernes de 8 a 5 y sábados hasta mediodía. Cierro de 12 a 1.', [SHUT, ...Array(5).fill('08:00-12:00+13:00-17:00'), '08:00-12:00']],
    ['abro a las 8 y cierro a las 5 de lunes a sabado', [SHUT, ...Array(6).fill(FULL)]],
    ['horario: L-V 8am-6pm, S 8am-1pm', [SHUT, ...Array(5).fill('08:00-18:00'), '08:00-13:00']],
    ['no trabajo domingos ni lunes, los demás dias de 8 a 5', [SHUT, SHUT, ...Array(5).fill(FULL)]],
    ['de 7 a 11 y de 2 a 6 de lunes a viernes', [SHUT, ...Array(5).fill('07:00-11:00+14:00-18:00'), SHUT]],
    ['trabajo lunes, miércoles y viernes de 2 a 6', [SHUT, '14:00-18:00', SHUT, '14:00-18:00', SHUT, '14:00-18:00', SHUT]],
    ['abro todos los dias menos el martes de 9 a 7', ['09:00-19:00', '09:00-19:00', SHUT, ...Array(4).fill('09:00-19:00')]],
    ['atiendo de ocho de la mañana a siete de la noche de lunes a sábado, los domingos hasta el mediodía', ['08:00-12:00', ...Array(6).fill('08:00-19:00')]],
    ['Monday to Friday from 8 to 5 and Saturday until noon', [SHUT, ...Array(5).fill(FULL), '08:00-12:00']],
    ['de 8 a 5', [SHUT, ...Array(6).fill(FULL)]],
  ])('hours: "%s"', (text, week) => expect(hours(text)).toEqual(week));
  it.each([
    ['Corte 150, barba 80, corte y barba 200', ['Corte 40 150', 'Barba 20 80', 'Corte y barba 60 200']],
    ['corte 150 barba 80 cejas 50', ['Corte 40 150', 'Barba 20 80', 'Cejas 15 50']],
    ['cobro 150 el corte y 80 la barba', ['Corte 40 150', 'Barba 20 80']],
    ['uñas en gel 350, uñas acrílicas a 600, dos horas', ['Uñas en gel 30 350', 'Uñas acrílicas 120 600']],
    ['cambio de aceite 350 córdobas 30 minutos, frenos 1,800 1 hora y media', ['Cambio de aceite 30 350', 'Frenos 90 1800']],
    ['Corte Q50. Barba Q30', ['Corte 40 50', 'Barba 20 30']],
  ])('prices: "%s"', (text, services) => expect(howTheyWork(text).services.map((one) => `${one.name} ${one.minutes} ${one.price}`)).toEqual(services));
  it('the name and the trade', () => expect(howTheyWork('mi barbería se llama Don Chepe, atiendo de lunes a viernes de 8 a 5')).toMatchObject({ name: 'Don Chepe', trade: 'barber' }));
  it('and invents nothing', () => { for (const text of ['hola', 'quiero vender mi moto', 'gracias Roxi', '']) expect(howTheyWork(text)).toMatchObject({ services: [] }); expect(howTheyWork('hola').week).toBeUndefined(); });
});

describe('Roxi hears that it is about a turn', () => {
  it.each([
    ['quiero apartar un turno en la barbería', 'find'], ['necesito cita para uñas en León', 'find'], ['hay espacio para corte mañana?', 'find'], ['reservame un turno para cortarme el pelo el sábado', 'find'], ['quien atiende con cita cerca', 'find'],
    ['atiendo con cita', 'offer'], ['quiero que mis clientes reserven solos', 'offer'], ['tengo una barbería y quiero que saquen turno en línea', 'offer'], ['necesito una agenda para mi salón', 'offer'], ['atiendo de lunes a sábado de 8 a 6, corte 150', 'offer'],
    ['quiero cortarme el pelo mañana en Managua', 'find'], ['dónde me puedo hacer un corte de pelo', 'find'], ['necesito hacerme las uñas el viernes', 'find'], ['quién me arregla la barba, quiero arreglarme la barba hoy', 'find'], ['quiero cortarle el pelo a mi hijo', 'find'], ['I need a haircut', 'find'],
    ['soy barbero, abro de lunes a sábado de 8 a 6 y cobro 150 el corte', 'offer'], ['tengo un salón, abrimos de martes a domingo de 9 a 7, uñas 300, tinte 800', 'offer'],
    ['qué turnos tengo hoy', 'mine'], ['a qué hora es mi turno', 'mine'], ['ya no puedo ir a mi turno', 'mine'], ['quién sigue', 'mine'],
  ])('"%s"', (text, how) => { expect(turnIn(text)?.how).toBe(how); expect(talk([text], { locale: 'es', today: new Date('2026-12-26T00:00:00Z'), place: 'web' })).toMatchObject({ do: 'turn', how }); });
  it.each(['quiero sacar cita para el pasaporte', 'necesito una cita con el doctor', 'necesito hora para el dentista', 'mi jefe me cambió mi turno', 'me toca turno de noche en la fábrica', 'farmacia de turno', 'trabajo de lunes a viernes de 8 a 5 y gano 9000', 'quiero una cita romántica', 'recuérdame la cita con el barbero mañana a las 3', 'reservar una mesa', 'cuidamos a mi mamá por turnos', 'cómo cortarme el pelo yo mismo', 'vendo máquina para corte de pelo', 'quiero aprender a hacerme las uñas', 'soy barbero y busco trabajo', 'soy mecánico, cuánto cobro por un cambio de aceite'])('and that this is something else: "%s"', (text) => expect(talk([text], { locale: 'es', today: new Date('2026-12-26T00:00:00Z'), place: 'web' }).do).not.toBe('turn'));
  it('said without the word "turno": the trade and the town, and how they work', () => {
    expect(turnIn('quiero cortarme el pelo mañana en Managua')).toEqual({ how: 'find', trade: 'barber', place: 'Managua' });
    expect(turnIn('necesito hacerme las uñas en León')).toEqual({ how: 'find', trade: 'nails', place: 'León' });
    const offer = turnIn('soy barbero, abro de lunes a sábado de 8 a 6 y cobro 150 el corte');
    expect(offer).toMatchObject({ how: 'offer', told: { trade: 'barber', services: [{ name: 'Corte', price: 150 }] } });
    expect(offer?.how === 'offer' && offer.told?.week?.map((day) => day.flat().join())).toEqual(['', ...Array.from({ length: 6 }, () => '480,1080')]);
  });
  it('with the town and the trade', () => expect(turnIn('necesito cita para uñas en León')).toEqual({ how: 'find', trade: 'nails', place: 'León' }));
});
