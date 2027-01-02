import { describe, expect, it } from 'vitest';
import { detailsIn, hasDetails } from '@/server/domains/discovery/details';
import type { Town } from '@/server/domains/geography/by-name';
import { plain } from '@/server/domains/roxi/guides/listen';

/** What somebody says around the thing that they want (docs/LOOK.md, "The box"). The names of the towns are given to it, so nothing here asks a database. */
const town = (code: string, name: string, level: Town['level'], at?: [number, number], people = 30_000): Town => ({ code, name, country: code.split('.')[1]!, level, people, ...(at ? { at } : {}) });
const TOWNS = new Map<string, Town[]>();
for (const one of [
  town('ca.ni.gr', 'Granada', 'state'), town('ca.ni.gr.granada', 'Granada', 'city', [11.93, -85.95], 90_000), town('ca.ni.gr.nandaime', 'Nandaime', 'town', [11.757, -86.053], 20_000), town('ca.ni.ms', 'Masaya', 'state'), town('ca.ni.ms.masaya', 'Masaya', 'city', [11.97, -86.1], 110_000),
  town('ca.ni.mn', 'Managua', 'state'), town('ca.ni.mn.managua', 'Managua', 'city', [12.13, -86.25], 970_000), town('ca.ni.le.leon', 'León', 'city', [12.43, -86.88], 140_000), town('ca.ni.ri.rivas', 'Rivas', 'city', [11.44, -85.83], 30_000), town('ca.ni.es.esteli', 'Estelí', 'city', [13.09, -86.35], 96_000),
  town('ca.cr.l.limon', 'Limón', 'city', [9.99, -83.03], 63_000), town('ca.ni.cs.mora', 'Mora', 'town', [11.5, -84.7], 900), town('na.mx.tab.frontera', 'Frontera', 'city', [18.5, -92.6], 22_000), town('na.mx.sin.costa-rica', 'Costa Rica', 'city', [24.6, -107.4], 24_000), town('ca.ni.sj.san-carlos', 'San Carlos', 'city', [11.12, -84.78], 13_000),
]) TOWNS.set(plain(one.name), [...(TOWNS.get(plain(one.name)) ?? []), one]);
const today = new Date('2027-01-01T00:00:00Z');
const read = (said: string) => { const { at, home, from, to, ...rest } = detailsIn(said, TOWNS, { today, country: 'ni' }); return { ...rest, ...(at ? { at: at.code } : {}), ...(home ? { home: home.code } : {}), ...(from ? { from: from.code } : {}), ...(to ? { to: to.code } : {}) }; };

describe('the details of a sentence', () => {
  it('tells where the work is from where they live, and that they go home every day', () => {
    expect(read('busco trabajo en Granada y vivo en Nandaime, necesito regresar a casa todos los días')).toEqual({ bare: 'busco trabajo', at: 'ca.ni.gr', home: 'ca.ni.gr.nandaime', daily: true });
    expect(read('I need a job near Granada but I live in Nandaime')).toEqual({ bare: 'I need a job', at: 'ca.ni.gr', home: 'ca.ni.gr.nandaime' });
    expect(read('soy de Rivas y busco chamba en managua')).toMatchObject({ bare: 'busco chamba', at: 'ca.ni.mn', home: 'ca.ni.ri.rivas' });
    expect(read('trabajo de bodeguero en Managua de noche, de lunes a viernes')).toMatchObject({ bare: 'trabajo de bodeguero', at: 'ca.ni.mn', hours: 'de noche', days: 'de lunes a viernes' });
  });

  it('tells where a way begins and where it ends', () => {
    for (const said of ['cómo llego de Masaya a Managua', 'bus from Masaya to Managua', 'un viaje entre Masaya y Managua', 'me lleva desde masaya hasta managua']) expect(read(said), said).toMatchObject({ from: 'ca.ni.ms', to: 'ca.ni.mn' });
    expect(read('quiero ir de Granada a Rivas mañana temprano')).toEqual({ bare: 'quiero ir', from: 'ca.ni.gr', to: 'ca.ni.ri.rivas', when: { date: '2027-01-02' } });
  });

  it('keeps the place with its distance, and looks in all of its department', () => {
    const { at } = detailsIn('cuartos en Granada', TOWNS, { today, country: 'ni' });
    expect(at).toMatchObject({ code: 'ca.ni.gr', name: 'Granada', at: [11.93, -85.95] });
  });

  it('hears money said in many ways, and never what is not money', () => {
    expect(read('tengo cinco mil córdobas para una refri usada con envío')).toEqual({ bare: 'para una refri usada', most: 5000, coin: 'NIO', delivery: true });
    expect(read('quiero comprar una bicicleta para mi hijo, tengo 2000')).toEqual({ bare: 'quiero comprar una bicicleta', most: 2000, whom: 'para mi hijo' });
    expect(read('I have 200 dollars for a used phone in León')).toMatchObject({ most: 200, coin: 'USD', at: 'ca.ni.le.leon' });
    // "No cueste más de" is a limit, and until 1 January 2027 "más de" was heard as the least that they wanted to pay.
    for (const said of ['una moto que no pase de 25 mil', 'una moto que no cueste más de 25000', 'una moto hasta 25000', 'una moto menos de 25 mil']) { const told = read(said); expect(told.most, said).toBe(25_000); expect(told.least, said).toBeUndefined(); }
    for (const said of ['tengo 3 hijos', 'tengo mil cosas que hacer', 'me ofrecen 1500 dólares por empacar desde mi casa', 'zapatos talla 38', 'iphone 13']) expect(read(said).most, said).toBeUndefined();
  });

  it('hears the day, and not every word that has one in it', () => {
    expect(read('ocupo un electricista urgente en Masaya')).toMatchObject({ bare: 'ocupo un electricista', when: { date: '2027-01-01' } });
    expect(read('una cama antes del domingo en San Carlos')).toMatchObject({ bare: 'una cama', when: { date: '2027-01-03', by: true }, at: 'ca.ni.sj.san-carlos' });
    for (const said of ['clases los sábados', 'trabajo por la mañana', 'no hay agua desde ayer']) expect(read(said).when, said).toBeUndefined();
  });

  it('does not take a word for a town', () => {
    for (const said of ['limón', 'un helado de mora', 'paso de frontera con carro', 'cuándo juega el real estelí', 'quiero viajar a Costa Rica', 'comida a domicilio', 'un flete', 'envío de dinero', 'buenas noches', 'se me fue la luz y tengo la refri llena']) { const { bare, ...told } = read(said); expect(told, said).toEqual({}); expect(bare, said).toBe(said); }
    expect(hasDetails(detailsIn('bicicleta', TOWNS, { today }))).toBe(false);
  });
});
