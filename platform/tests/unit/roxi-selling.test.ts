import { describe, expect, it } from 'vitest';
import { LISTING_CATEGORIES } from '@/server/domains/mercadito/rules';
import { adIn, categoryOf, hasCondition, lacksInAd, refused, sells } from '@/server/domains/roxi/writing/ad';
import { hear } from '@/server/domains/roxi/writing/hear';
import { asName, askedOfBook, noteIn } from '@/server/domains/roxi/writing/notebook';
import { PHRASES } from '@/server/domains/roxi/writing/intents';
import { talk, type About, type Say } from '@/server/domains/roxi/writing/talk';
import { writingEn } from '@/i18n/writing/en';
import { writingEs } from '@/i18n/writing/es';
import { joined } from '@/ui/roxi/listening';
import { sayable, toSay } from '@/ui/roxi/aloud';

/** docs/roxi/WRITING.md: an ad written with somebody, their notebook, what they wait for, and her answers out loud. */
const TODAY = new Date('2026-12-24T00:00:00Z');
const says = (messages: string[], more: Partial<About> = {}) => talk(messages, { locale: 'es', today: TODAY, place: 'web', ...more }) as Say & { country?: string };
const note = (text: string) => noteIn(text, TODAY);

describe('the notebook, from how people say it', () => {
  it('sales, with what they were and what they had cost', () => {
    expect(note('hoy vendi 1800 cordobas')).toEqual({ kind: 'sale', amount: '1800', currency: 'NIO' });
    expect(note('vendí 1,800 de frijoles y arroz')).toEqual({ kind: 'sale', amount: '1800', note: 'frijoles y arroz' });
    expect(note('vendi 3 gallinas a 150 cada una')).toEqual({ kind: 'sale', amount: '450', note: '3 gallinas' });
    expect(note('vendí 20 libras de frijoles por 600')).toEqual({ kind: 'sale', amount: '600', note: '20 libras de frijoles' });
    expect(note('vendí 500 y me costó 300')).toEqual({ kind: 'sale', amount: '500', cost: '300' });
    expect(note('ayer vendí C$1,250.50')).toEqual({ kind: 'sale', amount: '1250.5', currency: 'NIO', day: '2026-12-23' });
    expect(note('bendi 300 de pan')).toEqual({ kind: 'sale', amount: '300', note: 'pan' });
  });
  it('what was spent, and what was bought to sell', () => {
    expect(note('gasté 300 en luz')).toMatchObject({ kind: 'expense', amount: '300', note: 'luz' });
    expect(note('pagué Q150 de agua')).toMatchObject({ kind: 'expense', currency: 'GTQ' });
    expect(note('compré 2 quintales de arroz en 1800 para la pulpería')).toMatchObject({ kind: 'stock', amount: '1800', note: '2 quintales de arroz para la pulpería' });
  });
  it('who owes, who paid, and who is owed', () => {
    expect(note('doña maria me debe 200')).toEqual({ kind: 'owed_to_me', amount: '200', who: 'Doña Maria' });
    expect(note('me deve 200 doña marta')).toEqual({ kind: 'owed_to_me', amount: '200', who: 'Doña Marta' });
    expect(note('hoy la vecina de la esquina me quedó debiendo 50')).toMatchObject({ who: 'La vecina de la esquina', amount: '50' });
    expect(note('le fié 150 a don Carlos Ruiz de aceite y pan')).toEqual({ kind: 'owed_to_me', amount: '150', who: 'Don Carlos Ruiz', note: 'aceite y pan' });
    expect(note('anotale 200 a carlos')).toMatchObject({ kind: 'owed_to_me', amount: '200', who: 'Carlos' });
    // Julio is also a month.
    expect(note('don julio me pago 100')).toEqual({ kind: 'paid_to_me', amount: '100', who: 'Don Julio' });
    expect(note('le aboné 200 a doña Rosa')).toMatchObject({ kind: 'i_paid', who: 'Doña Rosa' });
  });
  it('and leaves alone whoever has a problem, a boss or a question', () => {
    for (const text of ['mi jefe me debe 5000', 'un cliente me debe y no paga', 'un amigo me debe 500', 'me deben 3000 de salario', 'mi vecina me debe desde agosto', 'le fié a una señora y ahora se esconde', 'ya vendi la moto', 'quiero vender mi moto en 800', 'pagué 300 de luz, es mucho', 'me pagan 300 el día', 'me prestaron 3000 y pago 300 por semana', 'anota que el cumple de Ana es el 5 de mayo', '¿doña María me debe 200?']) expect(note(text), text).toBeNull();
  });
  it('asks how much it was in all when there are two amounts', () => {
    expect(says(['vendi 500 de pan y 200 de leche'])).toMatchObject({ do: 'ask_note', what: 'amount', noted: { kind: 'sale' } });
    expect(says(['vendi 500 de pan y 200 de leche', '700'])).toMatchObject({ do: 'note', noted: { amount: '700' }, sure: false });
  });
  it('writes with a yes, and takes a correction for what it is', () => {
    const told = ['doña maría me debe 200'];
    expect(says(told)).toMatchObject({ do: 'note', sure: false });
    expect(says([...told, 'sí'])).toMatchObject({ do: 'note', sure: true, noted: { amount: '200' } });
    expect(says([...told, writingEs.remind.yes])).toMatchObject({ sure: true });
    expect(says([...told, 'no'])).toMatchObject({ do: 'words', key: 'ok' });
    expect(says([...told, 'no, eran 250'])).toMatchObject({ do: 'note', sure: false, noted: { amount: '250', who: 'Doña María' } });
    expect(says([...told, 'fue ayer'])).toMatchObject({ noted: { day: '2026-12-23' } });
    expect(says([...told, 'Doña María López'])).toMatchObject({ do: 'note', sure: false, noted: { who: 'Doña María López' } });
    // A yes to something written is not a yes to something else.
    expect(says([...told, 'sí', 'sí']).do).not.toBe('note');
    expect(says(['anotá una venta', '350'])).toMatchObject({ do: 'note', noted: { kind: 'sale', amount: '350' } });
    expect(says(['anotale 80 a', 'a Rosa'])).toMatchObject({ do: 'note', noted: { who: 'Rosa' } });
  });
  it('a number she had asked for is the answer, and not something to write down', () => {
    expect(says(['cuánto cobro por mis pasteles', 'gasté 300'])).toMatchObject({ do: 'ask', sum: 'price', slot: 'units' });
  });
  it('answers for the day, the week, the month, and for one person', () => {
    expect(askedOfBook('cuánto vendí hoy')).toEqual({ ask: 'sums', period: 'day', said: true });
    expect(askedOfBook(writingEs.book.goes)).toEqual({ ask: 'sums', period: 'day', said: false });
    expect(askedOfBook(writingEn.book.goes)).toEqual({ ask: 'sums', period: 'day', said: false });
    expect(says(['cuánto vendí hoy', 'y esta semana?'])).toMatchObject({ do: 'book', ask: 'sums', period: 'week' });
    expect(says(['cuánto vendí hoy', writingEs.book.period.month])).toMatchObject({ do: 'book', period: 'month' });
    expect(askedOfBook('quién me debe')).toEqual({ ask: 'owed' });
    expect(askedOfBook('cuánto me debe doña María')).toEqual({ ask: 'owed', who: 'Doña María' });
    for (const text of ['cuánto me debe mi jefe', 'cuánto me deben de vacaciones', 'cuánto debo pagar de aguinaldo', 'cuánto llevo ahorrado', 'cómo voy a pagar']) expect(askedOfBook(text), text).toBeNull();
  });
  it('takes over nothing that she already understood', () => {
    const told: string[] = [];
    for (const [what, said] of Object.entries(PHRASES)) for (const text of said.split('|')) {
      const { do: does } = says([text], { country: 'ni' });
      if (what !== 'sell' && ['note', 'ask_note', 'book', 'ask_ad', 'ad', 'no_ad', 'watch', 'ask_watch'].includes(does)) told.push(`${what}: ${text}`);
    }
    // This one is both: she offers to write it down.
    expect(told).toEqual(['owed_to_me: mi hermano me debe 3000']);
    for (const text of ['mis ventas están flojas', 'quiero ordenar mis gastos', 'dónde están mis ventas publicadas', 'quiero saber cuánto me deben si renuncio']) expect(askedOfBook(text), text).toBeNull();
  });
  it('writes a name as a name', () => {
    expect(asName('doña maria')).toBe('Doña Maria');
    expect(asName('la vecina de la esquina')).toBe('La vecina de la esquina');
    expect(asName('al distribuidor')).toBe('El distribuidor');
  });
});

describe('an ad, from how people sell', () => {
  const wants = (text: string) => { const top = hear(text, 1)[0]!; return sells(text, top.what === 'sell' && top.sure >= 0.5); };
  it('takes everything that was said at once', () => {
    expect(adIn('Vendo cama matrimonial, casi nueva, 200 dólares, Masaya')).toEqual({ what: 'Cama matrimonial', condition: 'like_new', price: '200', currency: 'USD', place: 'Masaya' });
    expect(adIn('vendo moto genesis 2019 buen estado 25 mil córdobas')).toEqual({ what: 'Moto genesis 2019', condition: 'used', price: '25000', currency: 'NIO' });
    expect(adIn('quiero vender mi refri marca LG de 14 pies, casi nueva, en 5000')).toEqual({ what: 'Refri marca LG de 14 pies', condition: 'like_new', price: '5000' });
    expect(adIn('alquilo cuarto con baño privado en 100 dólares al mes en esteli, solo personas tranquilas')).toEqual({ rent: true, what: 'Cuarto con baño privado', price: '100', currency: 'USD', per: 'al mes', place: 'Estelí', more: 'Solo personas tranquilas' });
    expect(adIn('vendo iphone 12 de 128 gb en 300 dolares, tiene la pantalla rayada')).toMatchObject({ what: 'Iphone 12 de 128 gb', price: '300', more: 'Tiene la pantalla rayada' });
    // The battery is new, and not the laptop.
    expect(adIn('vendo laptop hp 8gb ram, bateria nueva, 250 usd')).toEqual({ what: 'Laptop hp 8 gb ram', price: '250', currency: 'USD', more: 'Bateria nueva' });
    expect(adIn('tengo una moto del 2015 y la quiero vender rápido')).toEqual({ what: 'Moto del 2015' });
    expect(adIn('cómo publico un anuncio')).toEqual({});
  });
  it('knows who wants to sell, and who wants something else', () => {
    for (const text of ['quiero vender mi moto', 'vendo una cama en 200', 'tengo un ropero para vender', 'haceme el anuncio de mi bicicleta', 'alquilo cuarto en managua', 'ofrezco clases de inglés a 200 la hora', 'i want to sell my bike']) expect(wants(text), text).toBe(true);
    for (const text of ['vendo ropa usada y no me compra nadie', 'vendo pupusas, cómo consigo más clientes', 'en cuánto vendo mi moto', 'quiero vender comida desde mi casa', 'me mandaron mensaje por la cuna que vendo', 'busco una moto', 'venden motos', 'me voy de la casa que alquilo', 'quiero mandar la lista de lo que vendo con precios']) expect(wants(text), text).toBe(false);
  });
  it('asks for what is missing, one thing at a time, and only what it needs', () => {
    expect(says(['quiero vender mi moto'])).toMatchObject({ do: 'ask_ad', slot: 'price', first: true });
    expect(says(['quiero vender algo'])).toMatchObject({ do: 'ask_ad', slot: 'what' });
    expect(says(['vendo una cama en 200 dólares'])).toMatchObject({ do: 'ask_ad', slot: 'condition' });
    // A house, a class and tamales have no "used".
    for (const text of ['vendo terreno en Diriamba en 8000 dólares', 'ofrezco clases de inglés a 200 la hora', 'vendo nacatamales a 80 cada uno']) expect(says([text]), text).toMatchObject({ do: 'ask_ad', slot: 'more' });
    expect(says(['quiero vender mi moto', 'genesis 2019', '1200 dólares', 'usada', 'tiene los papeles al día'])).toMatchObject({ do: 'ad', ad: { what: 'Moto genesis 2019', price: '1200', currency: 'USD', condition: 'used', more: 'Tiene los papeles al día' } });
  });
  it('helps with the price, lets it wait, and takes "nada más" for an answer', () => {
    expect(says(['quiero vender mi moto', writingEs.ad.howMuch])).toMatchObject({ do: 'ask_ad', slot: 'price', help: true });
    expect(says(['quiero vender mi moto', 'no sé'])).toMatchObject({ help: true });
    expect(says(['quiero vender mi moto', writingEs.ad.later, 'Usado', writingEs.ad.nothing])).toMatchObject({ do: 'ad', ad: { price: '', condition: 'used', more: '' } });
    expect(says(['i want to sell my bike', writingEn.ad.later, 'Like new', writingEn.ad.nothing], { locale: 'en' })).toMatchObject({ do: 'ad', ad: { price: '', condition: 'like_new', more: '' } });
  });
  it('changes what they say is wrong, once it is written', () => {
    const done = ['vendo una cama en 200 dólares en masaya', 'como nueva', 'nada más'];
    expect(says([...done, 'el precio es 180'])).toMatchObject({ do: 'ad', ad: { price: '180', currency: 'USD', what: 'Cama' } });
    expect(says([...done, 'agregale que tiene garantía'])).toMatchObject({ do: 'ad', ad: { more: 'Tiene garantía' } });
    expect(says([...done, 'está usada'])).toMatchObject({ do: 'ad', ad: { condition: 'used' } });
    expect(says([...done, 'gracias'])).toMatchObject({ do: 'words', key: 'thanks' });
  });
  it('lets go when they change the subject, and danger goes first', () => {
    expect(says(['quiero vender mi moto', 'busco trabajo de albañil'])).toMatchObject({ do: 'search', scope: 'work' });
    expect(says(['quiero vender mi moto', 'mi esposo me pega'])).toMatchObject({ do: 'danger' });
    expect(says(['quiero vender mi moto', 'no'])).toMatchObject({ do: 'words', key: 'ok' });
    expect(says(['quiero vender mi moto', 'cuánto es 25 por 40', '1000'])).toMatchObject({ do: 'ask_ad', slot: 'condition', ad: { price: '1000' } });
  });
  it('does not write an ad for a weapon or a drug', () => {
    expect(refused('vendo pistola 9mm')).toBe(true);
    expect(refused('vendo pistola de silicón')).toBe(false);
    expect(refused('vendo mesa de madera')).toBe(false);
    expect(says(['vendo marihuana'])).toMatchObject({ do: 'no_ad' });
  });
  it('puts each thing where people look for it', () => {
    const where = (what: string) => categoryOf({ what });
    expect([where('Moto genesis 2019'), where('Casa de 3 cuartos'), where('Mesa para la casa'), where('Clases de inglés'), where('Iphone 12'), where('Bicicleta aro 26'), where('Zapatos nike'), where('Nacatamales')]).toEqual(['vehicles', 'real_estate', 'home', 'services', 'electronics', 'sports', 'fashion', 'classifieds']);
    expect((LISTING_CATEGORIES as readonly string[]).includes(where('Algo raro'))).toBe(true);
    expect(hasCondition({ what: 'Gallinas' })).toBe(false);
    expect(lacksInAd({ what: 'Cama', price: '', condition: 'used', more: '' })).toBeNull();
  });
});

describe('what they are waiting for', () => {
  it('is told apart from a reminder', () => {
    expect(says(['avisame cuando haya una refri de menos de 5000 córdobas en masaya'])).toMatchObject({ do: 'watch', query: 'refri', place: 'masaya', most: '5000', currency: 'NIO', scope: 'mercadito', sure: false });
    expect(says(['avísame si sale trabajo de cocinera en Estelí'])).toMatchObject({ do: 'watch', scope: 'work', query: 'cocinera', place: 'Estelí' });
    expect(says(['avisame mañana a las 5 que tengo cita'])).toMatchObject({ do: 'remind' });
    expect(says(['busco un piano', writingEs.watch.yes])).toMatchObject({ do: 'watch', query: 'piano', sure: true });
    expect(says(['busco un piano', 'sí'])).toMatchObject({ do: 'watch', query: 'piano', sure: false });
    // "Perfecto", after what she found, is no request.
    expect(says(['busco un piano', 'perfecto']).do).not.toBe('watch');
    expect(says(['busco un piano', 'sí'], { place: 'whatsapp' }).do).not.toBe('watch');
    expect(says(['avisame cuando haya una refri', 'sí'])).toMatchObject({ do: 'watch', sure: true });
  });
});

describe('out loud', () => {
  it('amounts and telephones are said as people say them', () => {
    const say = (text: string, country?: string) => sayable(text, { locale: 'es', country });
    expect(say('Doña María te debe C$1,800')).toBe('Doña María te debe 1800 córdobas');
    expect(say('Q 1,800 y L 200 y ₡5,000')).toBe('1800 quetzales y 200 lempiras y 5000 colones');
    expect(say('$1,200.50')).toBe('1200.50 dólares');
    expect(say('entre NIO 1,100 y USD 40')).toBe('entre 1100 córdobas y 40 dólares');
    expect(say('$1,200', 'mx')).toBe('1200 pesos');
    expect(say('US$40, MX$1,200, BZ$20 y B/. 15')).toBe('40 dólares, 1200 pesos, 20 dólares de Belice y 15 balboas');
    expect(say('«Pagar la luz», mira https://yavaya.lat/x')).toBe('Pagar la luz, mira');
    expect(toSay({ lines: ['Llama ahora.'], phones: [{ label: 'Policía', number: '118' }], links: [], chips: [] }, { locale: 'es' })).toEqual(['Llama ahora.', 'Policía: 1 1 8.']);
  });
  it('the choices go last, and nothing is too long for a telephone', () => {
    expect(toSay({ lines: ['¿Cómo está?'], links: [], chips: ['Nuevo', 'Usado'] }, { locale: 'es' })).toEqual(['¿Cómo está?', 'Nuevo o Usado.']);
    const long = toSay({ lines: [`${'Una frase que sigue. '.repeat(30)}`], links: [], chips: [] }, { locale: 'es' });
    expect(long.length).toBeGreaterThan(2);
    expect(Math.max(...long.map((piece) => piece.length))).toBeLessThanOrEqual(180);
  });
  it('what an Android gives twice is heard once', () => {
    expect(joined(['quiero', 'quiero vender', 'quiero vender mi moto'])).toBe('quiero vender mi moto');
    expect(joined(['quiero vender', ' mi moto'])).toBe('quiero vender mi moto');
    expect(joined([''])).toBe('');
  });
});
