import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BUS_RULES as R } from '@/config/business-rules';
import { createTranslator } from '@/i18n';
import { busWords } from '@/app/bus/words';
import { emptyCorner, frameOf, inkOn, names, pathOf, place, viewOf } from '@/ui/bus/draw';
import { decode, meters, openNetwork, roadOf, routeOf, routes, stopName, type Point, type RawNetwork } from '@/ui/bus/network';
import { onFoot, plan } from '@/ui/bus/plan';
import { lookFor, moved, openPlaces, readBlocks, type RawPlaces } from '@/ui/bus/places';
import { progress } from '@/ui/bus/ride';
import { blocks, heads, sayClock } from '@/ui/bus/say';
import { asText, byNow, clockOf, refsOf, running, sayHours, saying, steps } from '@/ui/bus/tell';
import { busIn } from '@/server/domains/roxi/writing/bus';

/** The buses of Managua (docs/BUS.md), with the same files that the telephone gets. */
const read = <T,>(name: string): T => JSON.parse(readFileSync(`public/bus/${name}`, 'utf8')) as T;
const network = openNetwork(read<RawNetwork>('managua.json'));
const places = openPlaces(read<RawPlaces>('managua-lugares.json'), network);
const shops = openPlaces(read<RawPlaces>('managua-negocios.json'), null, read<RawPlaces>('managua-lugares.json'));
const say = saying(busWords(createTranslator('es')));
const at = (name: string) => lookFor(places, name, 1)[0]!;
const noon = clockOf(network.zone, new Date('2026-12-28T18:00:00Z'));

describe('the map', () => {
  it('has every line whole: its stops, its road, its fare and its hours', () => {
    expect(routes(network).length).toBeGreaterThanOrEqual(40);
    expect(network.stops.length).toBeGreaterThan(1_500);
    for (const line of network.lines) {
      expect(line.stops.length, line.ref).toBeGreaterThan(5);
      expect(line.at).toHaveLength(line.stops.length);
      expect([...line.far].sort((a, b) => a - b)).toEqual(line.far);
      expect(line.min).toBeGreaterThan(10); expect(line.fare).toBeGreaterThan(0); expect(line.long).toBeGreaterThan(3_000);
      line.stops.forEach((stop, nth) => expect(meters(network.stops[stop]!.at, line.path[line.at[nth]!]!), `${line.ref} ${nth}`).toBeLessThan(200));
    }
    // Every route goes there and comes back.
    for (const ref of routes(network)) expect(routeOf(network, ref.toLowerCase()).length, ref).toBe(2);
  });
  it('reads the lines of Google', () => { expect(decode('_p~iF~ps|U_ulLnnqC_mqNvxq`@')).toEqual([[3_850_000, -12_020_000], [4_070_000, -12_095_000], [4_325_200, -12_645_300]]); });
  it('is drawn with the lake on top, and nothing outside of what has to be seen', () => {
    const frame = frameOf(network); const [a, b] = [at('UCA').at, at('Mercado Huembes').at];
    expect(place(frame, moved(a, 1_000, 0))[1]).toBeLessThan(place(frame, a)[1]);
    const view = viewOf(frame, [a, b], 1.12);
    for (const point of [a, b]) { const [x, y] = place(frame, point); expect(x).toBeGreaterThan(view.x); expect(x).toBeLessThan(view.x + view.w); expect(y).toBeGreaterThan(view.y); expect(y).toBeLessThan(view.y + view.h); }
    expect(view.w / view.h).toBeCloseTo(1.12);
    expect(pathOf(frame, [a, b])).toMatch(/^M\d+ \d+l-?\d+ -?\d+$/);
    expect([inkOn('#45b549'), inkOn('#6d2fba')]).toEqual(['#14110c', '#fff']);
  });
});

describe('how people name a place', () => {
  it.each([['huembes', /Huembes/], ['belo horisonte', /Bello Horizonte/], ['siete sur', /7 Sur/], ['barrio monseñor lezcano', /Lezcano/], ['rotonda el gueguense', /^Rotonda El Güegüense/], ['dennis martinez', /Soberanía/], ['universidad centroamericana', /Casimiro|UCA/], ['salvador allende', /^Puerto Salvador Allende/], ['price smart', /Price Smart/]])('finds "%s"', (text, name) => { expect(at(text).name).toMatch(name); });
  it('finds what the map only knows in part when there is nothing better', () => {
    expect(lookFor(places, 'aeropuerto sandino')).toEqual([]);
    expect(lookFor(places, 'aeropuerto sandino', 3, true)[0]!.name).toMatch(/Aeropuerto/);
    expect(lookFor(places, 'xqzptl', 3, true)).toEqual([]);
  });
  it('knows the shops too, and a word that the language keeps for itself is only a word', () => {
    expect(shops.length).toBeGreaterThan(5_000);
    expect(lookFor(shops, 'pulpería karla', 1)[0]?.name ?? '').toMatch(/Karla/i);
    for (const word of ['constructor', 'toString', '__proto__', 'hasOwnProperty']) expect(() => [lookFor(shops, word), lookFor(places, word), busIn(`qué bus va a ${word}`)]).not.toThrow();
  });
  it('writes the names on the map where there is room, and none over another', () => {
    const view = { x: 0, y: 0, w: 390, h: 348 };
    const [there, near, same] = names(view, 390, [{ at: [200, 200], text: 'Metrocentro', pin: true }, { at: [206, 190], text: 'Catedral de Managua', pin: false }, { at: [380, 340], text: 'Un nombre larguísimo que no cabe en ningún lado de este mapa', pin: false }]);
    expect(there).toMatchObject({ anchor: 'middle' }); expect(near).not.toBeNull(); expect(same).toBeNull();
    // The stop is nearly under the pin, and both are near the edge.
    expect(names(view, 390, [{ at: [352, 158], text: 'Mercado Mayoreo', pin: true }, { at: [346, 153], text: 'Mercado Mayoreo Sur', pin: false }]).every(Boolean)).toBe(true);
    expect(emptyCorner(view, 390, [[380, 20]])).toBe('top-left'); expect(emptyCorner(view, 390, [])).toBe('top-right');
  });
  it.each([
    ['de la rotonda Bello Horizonte, 2 cuadras al lago y 1 arriba', 'la rotonda bello horizonte', 168, 84], ['De Metrocentro 1c al sur 2 1/2 c. abajo', 'metrocentro', -84, -210], ['media cuadra al lago de la UCA', 'la uca', 42, 0],
    ['del mercado huembes 50 varas arriba', 'mercado huembes', 0, 42], ['de la iglesia, una cuadra y media al sur', 'la iglesia', -126, 0],
  ])('understands "%s"', (text, base, north, east) => { expect(readBlocks(text)).toEqual({ base, north: expect.closeTo(north), east: expect.closeTo(east) }); });
  it('leaves alone what only looks like it', () => { for (const text of ['colegio 2 de agosto', 'km 9 carretera sur', 'metrocentro']) expect(readBlocks(text)).toBeNull(); });
  it('moves the place that many cuadras, and says them back', () => {
    const [base, there] = [at('Rotonda Bello Horizonte'), at('de la rotonda Bello Horizonte 2 cuadras al lago y 1 arriba')];
    expect(there.name).toBe(base.name);
    expect(blocks(base.at, there.at)).toEqual([{ n: 2, way: 'lake' }, { n: 1, way: 'up' }]);
  });
});

describe('which bus', () => {
  it('goes from one place to another, with where to get on and off', () => {
    const [from, to] = [at('Rotonda Bello Horizonte'), at('Metrocentro')];
    const [trip] = plan(network, from.at, to.at);
    expect(trip!.rides).toHaveLength(1);
    expect(refsOf(network, trip!.rides[0]!)).toEqual(expect.arrayContaining(['105', '102', '168']));
    const { line, on, off } = trip!.rides[0]!; const { stops } = network.lines[line]!;
    expect(off).toBeGreaterThan(on);
    expect(meters(from.at, network.stops[stops[on]!]!.at)).toBeLessThan(R.reach[0]); expect(meters(to.at, network.stops[stops[off]!]!.at)).toBeLessThan(R.reach[0]);
  });
  it('is found between any two well known places, and quickly', () => {
    const towns = ['Mercado Huembes', 'Mercado Oriental', 'Mercado Mayoreo', 'Ciudad Sandino', 'Metrocentro', 'UCA', 'Villa Libertad', 'Hospital Lenín Fonseca', 'La Subasta', 'Batahola Sur', 'San Judas', 'Linda Vista Sur'];
    const start = performance.now(); let changes = 0; let all = 0;
    for (const a of towns) for (const b of towns) if (a !== b) { const trips = plan(network, at(a).at, at(b).at); all += 1; expect(trips.length, `${a} → ${b}`).toBeGreaterThan(0); if (trips[0]!.rides.length > 1) changes += 1; for (const { rides } of trips) if (rides.length > 1) expect(network.lines[rides[0]!.line]!.ref).not.toBe(network.lines[rides[1]!.line]!.ref); }
    expect(changes / all).toBeLessThan(0.5);
    expect((performance.now() - start) / all).toBeLessThan(150);
  });
  it('says when it is as well to walk, and has nothing to say of another town', () => {
    const { at: here } = at('Metrocentro');
    expect(onFoot(here, moved(here, 300, 0))).toBeGreaterThan(3); expect(onFoot(here, moved(here, 3_000, 0))).toBeNull();
    expect(plan(network, here, [1_243_000, -8_688_000])).toEqual([]);
  });
  it('puts first the ones that still pass', () => {
    const trips = plan(network, at('Rotonda Bello Horizonte').at, at('Metrocentro').at);
    const night = clockOf(network.zone, new Date('2026-12-29T02:20:00Z'));
    expect(night).toEqual({ minutes: 20 * 60 + 20, day: 0 });
    const [first] = byNow(network, trips, night);
    const passes = trips.some(({ rides }) => rides.every((ride) => [ride, ...ride.also].some(({ line, on }) => ['open', 'soon'].includes(running(network.lines[line]!, on, night)))));
    if (passes) expect(['open', 'soon']).toContain(running(network.lines[first!.rides[0]!.line]!, first!.rides[0]!.on, night));
    expect(byNow(network, trips, noon)).toHaveLength(trips.length);
  });
  it('is told in cuadras, with the stop before theirs, and nothing is left unsaid', () => {
    const [from, to] = [at('Mercado Oriental'), at('Hospital Lenín Fonseca')];
    const [trip] = plan(network, from.at, to.at);
    const told = steps(say, network, trip!, to.name);
    expect(told.map(({ kind }) => kind)).toEqual([...trip!.rides.flatMap(() => ['walk', 'take', 'off']), 'end']);
    const text = asText(say, told, to.name, 'https://yavaya.lat/bus');
    expect(text).toMatch(/Toma la /); expect(text).toMatch(/Bájate en «/); expect(text).toMatch(/La parada anterior a la tuya es «/);
    expect(text).not.toMatch(/undefined|NaN|\{|«»/); expect(text).not.toContain('Mercado Oriental,');
    const line = network.lines[trip!.rides[0]!.line]!;
    expect(sayHours(say, line, 0, noon).text).toMatch(/Hoy sale de .* entre las \d+:\d\d am y las \d+:\d\d pm\./);
    expect(running(line, 0, { minutes: 180, day: 0 })).toBe('early'); expect(running(line, 0, { minutes: 1_439, day: 0 })).toBe('late');
    expect([sayClock(285), sayClock(720), sayClock(1_200)]).toEqual(['4:45 am', '12:00 pm', '8:00 pm']);
  });
  it('knows which way a road starts', () => { const a: Point = [1_213_000, -8_627_000]; expect([heads([a, moved(a, 400, 20)]), heads([a, moved(a, 0, -400)]), heads([a])]).toEqual(['lake', 'down', null]); });
});

describe('on the bus', () => {
  const line = routeOf(network, '110')[0]!; const [on, off] = [4, 14];
  it('counts the stops that are left, and says it in time', () => {
    let before: number | null = null; const heard: string[] = []; const lefts: number[] = [];
    // The telephone says where it is every so many metres, with the error that it has.
    for (const [i, point] of roadOf(line, on, off).entries()) {
      const now = progress(line, on, off, moved(point, (i % 3) * 12 - 12, (i % 2) * 15), before);
      before = now.at.far; lefts.push(now.left); if (heard.at(-1) !== now.ahead) heard.push(now.ahead);
    }
    expect(heard).toEqual(['riding', 'soon', 'next', 'here']);
    expect(lefts[0]).toBeGreaterThanOrEqual(off - on - 1); expect(lefts.every((left, i) => !i || left <= lefts[i - 1]!)).toBe(true);
  });
  it('sees that they went too far, and that they are not on this road', () => {
    const beyond = line.path[line.at[off + 3]!]!;
    expect(progress(line, on, off, beyond, line.far[off]!).ahead).toBe('passed');
    expect(progress(line, on, off, moved(line.path[line.at[8]!]!, 2_500, 0), null).at.off).toBeGreaterThan(R.offRoad);
  });
  it('is right on every line, from end to end', () => {
    for (const one of network.lines) {
      const last = one.stops.length - 1; let before: number | null = null; let end = '';
      for (const point of one.path) { const now = progress(one, 0, last, point, before); before = now.at.far; end = now.ahead; }
      expect(end, `${one.ref} ${one.from}`).toBe('here');
    }
  });
});

describe('how people ask Roxi', () => {
  it.each([
    ['¿Qué bus me lleva de la UCA al Huembes?', { how: 'trip', from: 'la uca', to: 'huembes' }], ['qué ruta va al mercado oriental', { how: 'trip', to: 'mercado oriental' }], ['como llego en bus a metrocentro desde bello horizonte', { how: 'trip', from: 'bello horizonte', to: 'metrocentro' }],
    ['qué bus agarro para ir al mayoreo', { how: 'trip', to: 'mayoreo' }], ['Which bus goes from UCA to Huembes?', { how: 'trip', from: 'uca', to: 'huembes' }], ['qué bus tomo de aquí a la subasta', { how: 'trip', to: 'la subasta', here: true }],
    ['qué rutas pasan por la UCA', { how: 'passes', at: 'la uca' }], ['por dónde pasa la 110', { how: 'route', route: '110' }], ['a qué hora es el último bus de la ruta 114', { how: 'route', route: '114', hours: true }], ['horario de la ruta MR4', { how: 'route', route: 'MR4', hours: true }], ['ruta 120', { how: 'route', route: '120' }],
  ])('"%s"', (text, said) => { expect(busIn(text)).toEqual(said); });
  it('leaves alone what is not that', () => { for (const text of ['vendo un bus', 'busco trabajo de chofer de bus', 'perdí mi teléfono en el bus', '¿a cuánto está el arroz?', 'quiero ir a la barbería a las 6', 'la 110 cuesta mucho', 'necesito un préstamo de 500']) expect(busIn(text), text).toBeNull(); });
  it('takes the place that was missing', () => {
    expect(busIn('desde la UCA', { to: 'huembes' })).toEqual({ how: 'trip', from: 'la uca', to: 'huembes' });
    expect(busIn('al Mayoreo', {})).toEqual({ how: 'trip', to: 'mayoreo' });
    expect(busIn('donde estoy', { to: 'huembes' })).toEqual({ how: 'trip', to: 'huembes', here: true });
  });
});
