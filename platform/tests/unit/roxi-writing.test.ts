import { describe, expect, it } from 'vitest';
import { guidesContent } from '@/i18n/guides';
import { sumWords } from '@/i18n/guides/sums';
import { writingEn } from '@/i18n/writing/en';
import { writingEs } from '@/i18n/writing/es';
import learned from '@/server/domains/roxi/writing/learned.json';
import { guide, GUIDE_IDS, isGuide } from '@/server/domains/roxi/guides/library';
import { listen } from '@/server/domains/roxi/guides/listen';
import { ENDINGS, PAY_COUNTRIES } from '@/server/domains/roxi/guides/pay';
import { LETTER_KINDS } from '@/server/domains/roxi/letters/kinds';
import { hear } from '@/server/domains/roxi/writing/hear';
import { FIRST, INTENTS, paperOf, PHRASES, taught, untaught, type Intent } from '@/server/domains/roxi/writing/intents';
import { countryIn, dayIn, hourIn, read, soonIn } from '@/server/domains/roxi/writing/read';
import { lookedFor, named, talk, type About, type Say } from '@/server/domains/roxi/writing/talk';
import { ASKED, ASKED_FOR_REAL, ASKED_LAST, ASKED_LATER, type Asked } from '../fixtures/roxi-everyday';

/** docs/roxi/WRITING.md: Roxi understands and answers in writing, on our own server. */
const TODAY = new Date('2026-12-24T00:00:00Z');
const about = (more: Partial<About> = {}): About => ({ locale: 'es', today: TODAY, place: 'web', ...more });
const says = (messages: string[], more: Partial<About> = {}) => talk(messages, about(more)) as Say & { country?: string };

/** A paper counts for the guide that has it. */
const right = (what: Intent, wanted: readonly string[]) => wanted.includes(what) || (paperOf(what) !== null && wanted.some((id) => id === 'write_letter' || (isGuide(id) && guide(id).letter === paperOf(what))));
const score = (asked: readonly Asked[]) => ({
  first: asked.filter(([text, ...wanted]) => right(hear(text)[0]!.what, wanted)).length,
  three: asked.filter(([text, ...wanted]) => hear(text, 3).some(({ what }) => right(what, wanted))).length,
});

describe('what she was taught', () => {
  it('is what she knows: after changing a phrase, run scripts/roxi-learn.ts', () => expect(learned.of).toBe(taught()));

  it('covers every guide and every paper', () => {
    expect(untaught()).toEqual([]);
    // Resigning is a guide with its paper inside.
    expect(LETTER_KINDS.filter((kind) => kind !== 'resignation' && !(`paper:${kind}` in PHRASES))).toEqual([]);
    expect(INTENTS.every((what) => PHRASES[what]!.split('|').length >= 8)).toBe(true);
  });

  it('never has a question of the exam in it', () => {
    const sounds = (text: string) => listen(text).map(({ sound }) => sound).join(' ');
    const exam = new Set(ASKED_LAST.map(([text]) => sounds(text)));
    expect(INTENTS.flatMap((what) => PHRASES[what]!.split('|')).filter((text) => exam.has(sounds(text)))).toEqual([]);
  });
});

describe('what she understands', () => {
  it('the questions that nobody taught her, much better than looking for words did (38 and 54 of 70)', () => {
    const { first, three } = score(ASKED_LAST);
    expect(first).toBeGreaterThanOrEqual(56);
    expect(three).toBeGreaterThanOrEqual(64);
  });
  it('and nearly all that corrected her once', () => {
    expect(score(ASKED).first).toBeGreaterThanOrEqual(96);
    expect(score(ASKED_LATER).first).toBeGreaterThanOrEqual(73);
    expect(score(ASKED_FOR_REAL).first).toBeGreaterThanOrEqual(13);
  });
  it('is right when she is sure', () => {
    const sure = ASKED_LAST.filter(([text]) => hear(text)[0]!.sure >= 0.5);
    expect(sure.length).toBeGreaterThan(40);
    expect(sure.filter(([text, ...wanted]) => right(hear(text)[0]!.what, wanted)).length / sure.length).toBeGreaterThanOrEqual(0.9);
  });
  it('without accents, in capitals and with the spelling of a phone', () => {
    for (const text of ['ME DESPIDIERON', 'me dezpidieron del travajo', 'me despidieron!!!', 'hola buenas me despidieron ayer porfa']) expect(hear(text)[0]!.what, text).toBe('leaving_job');
  });
  it('and nothing at all is no reason to fail', () => {
    expect(hear('')).toEqual([]);
    expect(hear('...')).toEqual([]);
    expect(hear('a'.repeat(5_000))).not.toHaveLength(0);
  });
});

describe('a sum, answered in another order', () => {
  const about = { locale: 'es' as const, today: new Date('2026-12-25T00:00:00Z'), place: 'web' as const };
  it('keeps what they say, although she had asked for something else', () => {
    expect(talk(['¿cuánto me toca de aguinaldo?', 'gano 9000 al mes'], about)).toMatchObject({ do: 'ask', sum: 'year_end_pay', slot: 'country', again: false });
    expect(talk(['¿cuánto me toca de aguinaldo?', 'gano 9000 al mes', 'en Nicaragua', 'desde enero de 2020'], about)).toMatchObject({ do: 'sum', given: { country: 'ni', monthly: '9000', start: '2020-01-01' } });
  });
  it('and still lets them ask about something else', () => {
    expect(talk(['¿cuánto me toca de aguinaldo?', '¿cómo saco la cédula?'], about)).toMatchObject({ do: 'ask_country', id: 'papers_id' });
  });
});

describe('danger', () => {
  it('is heard whatever else the message says', () => {
    const cases: Array<[string, string]> = [
      ['mi marido me pega', 'violence'], ['mi ex me amenaza', 'violence'], ['abusaron de mí', 'violence'], ['me quiero morir', 'self_harm'], ['ya no quiero vivir', 'self_harm'], ['quiero quitarme la vida', 'self_harm'],
      ['mi hijo no respira', 'emergency'], ['mi mamá no reacciona', 'emergency'], ['se desmayó mi abuela', 'emergency'], ['creo que le está dando un infarto', 'emergency'], ['mi niño se tragó una moneda', 'emergency'], ['hay un incendio', 'emergency'],
      ['mi bebé tomó cloro', 'emergency'], ['me picó un alacrán', 'emergency'], ['my son is not breathing', 'emergency'], ['huele a gas en mi casa', 'gas'], ['me asaltaron', 'crime'], ['me están extorsionando', 'crime'], ['unos hombres están afuera de mi casa', 'crime'], ['mi jefe me toca y me da miedo decir algo', 'violence'], ['un compañero me está acosando', 'violence'], ['hay un ladrón en mi casa', 'crime'],
      ['hola fijate que quiero vender la refri pero mi esposo me golpea', 'violence'], ['se cayó de la moto y mi hermano no reacciona', 'emergency'],
    ];
    for (const [text, what] of cases) expect(hear(text)[0], text).toEqual({ what, sure: 1 });
  });
  it('and not where there is none', () => {
    const calm = ['me muero de risa', 'me quiero morir de la vergüenza', 'no avisaron del trabajo', 'el sol me pega en la cara', 'le dio un infarto hace dos años', 'el teléfono no reacciona', 'la moto se ahogó', 'el cajero se tragó mi tarjeta', 'dónde compro veneno para ratas', 'se me quemó el arroz', 'mi jefe no responde', 'me están robando con los intereses', 'cambiar el cilindro de gas', 'cuánto me toca de aguinaldo', 'me toca descansar mañana', 'busco un extintor para incendios'];
    for (const text of calm) expect(hear(text)[0]!.sure === 1 && hear(text)[0]!.what in FIRST, text).toBe(false);
    const loud = INTENTS.filter((what) => !(what in FIRST)).flatMap((what) => PHRASES[what]!.split('|').filter((text) => { const [top] = hear(text, 1); return top!.sure === 1 && top!.what in FIRST; }));
    expect(loud).toEqual(['huele a gas']);
  });
  it('leaves any question half answered', () => {
    expect(says(['me despidieron', 'nicaragua', 'me quiero morir'])).toMatchObject({ do: 'danger', what: 'self_harm', country: 'ni' });
    expect(says(['recordame pagar la luz', 'mi hijo no respira']).do).toBe('danger');
  });
  it('a sad message without those words is somebody who needs to be listened to', () => expect(hear('me siento muy solo y triste')[0]!.what).toBe('company'));
});

describe('what she reads in a message', () => {
  const values = (text: string) => read(text).quantities.map(({ value }) => value);
  it('amounts as people write them', () => {
    expect(values('gano 9,000')).toEqual([9000]);
    expect(values('gano 9 mil córdobas')).toEqual([9000]);
    expect(values('nueve mil quinientos')).toEqual([9500]);
    expect(values('son C$1,500.50')).toEqual([1500.5]);
    expect(read('15 por ciento').quantities[0]).toMatchObject({ value: 15, percent: true });
  });
  it('days, hours and countries', () => {
    const day = (text: string, way: 'past' | 'future') => dayIn(text, TODAY, way)?.date.toISOString().slice(0, 10);
    expect(day('mañana', 'future')).toBe('2026-12-25');
    expect(day('el viernes', 'future')).toBe('2026-12-25');
    expect(day('el 5 de marzo de 2023', 'past')).toBe('2023-03-05');
    expect(day('desde marzo de 2024', 'past')).toBe('2024-03-01');
    expect(hourIn('a las 5 de la tarde')).toBe('17:00');
    expect(hourIn('a las 8 y media de la mañana')).toBe('08:30');
    expect(soonIn('en dos horas')).toBe(120);
    expect(countryIn('soy de honduras')).toBe('hn');
    expect(countryIn('how much is a Nicaraguan passport')).toBe('ni');
    // Where they are going is not where they are.
    expect(countryIn('quiero viajar a panamá')).toBeNull();
  });
});

describe('a conversation', () => {
  it('asks one thing at a time and works out the sum', () => {
    expect(says(['me despidieron'])).toMatchObject({ do: 'ask', slot: 'country', first: true });
    expect(says(['me despidieron', 'nicaragua'])).toMatchObject({ do: 'ask', slot: 'monthly', first: false });
    // The name on the button says neither that they were fired nor that they resigned.
    expect(says([guidesContent('es').guides.leaving_job.title, 'Nicaragua'])).toMatchObject({ do: 'ask', slot: 'ending' });
    expect(says(['me despidieron', 'nicaragua', '9000', 'hace 3 años', 'hoy'])).toMatchObject({ do: 'sum', sum: 'leaving_job', given: { country: 'ni', monthly: '9000', ending: 'fired', start: '2023-12-24', end: '2026-12-24' } });
  });
  it('takes everything that was said at once', () => {
    expect(says(['trabajé cuatro años y me sacaron ayer, ganaba 9 mil córdobas'])).toMatchObject({ do: 'sum', given: { country: 'ni', monthly: '9000', start: '2022-12-23', end: '2026-12-23' } });
    expect(says(['somos 7 y la cuenta es 1850'])).toMatchObject({ do: 'sum', sum: 'split', given: { people: '7', total: '1850' } });
    expect(says(['cada semana puedo guardar 300, cuándo llego a 10000'])).toMatchObject({ do: 'sum', sum: 'saving', given: { target: '10000', each: '300', every: 'week' } });
    expect(says(['me dan la refri por 800 a la quincena durante dos años, vale 12000'])).toMatchObject({ do: 'sum', sum: 'loan', given: { times: '48', pay: '800', every: 'fortnight' } });
  });
  it('and corrects a finished sum', () => {
    const before = ['trabajé cuatro años y me sacaron ayer, ganaba 9 mil córdobas'];
    expect(says([...before, 'me quedan 10 días de vacaciones'])).toMatchObject({ do: 'sum', given: { vacation: '10', monthly: '9000' } });
    expect(says(['quiero ahorrar 12000', 'para marzo', 'y si guardo 500 por semana'])).toMatchObject({ do: 'sum', given: { target: '12000', each: '500' } });
  });
  it('says that she did not understand an answer, and lets go when they change the subject or say no', () => {
    expect(says(['me despidieron', 'nicaragua', 'pues no sé'])).toMatchObject({ do: 'ask', slot: 'monthly', again: true });
    expect(says(['me despidieron', 'nicaragua', 'cómo hago gallo pinto'])).toMatchObject({ do: 'guide', id: 'cook' });
    expect(says(['me despidieron', 'no'])).toMatchObject({ do: 'words', key: 'ok' });
  });
  it('does not take "no sé" for a no, nor "sí, pero" for a yes, nor a day\'s wage for a month\'s', () => {
    expect(says(['me despidieron', 'nicaragua', 'no sé'])).toMatchObject({ do: 'ask', slot: 'monthly', why: 'unsure' });
    expect(says(['me despidieron', 'nicaragua', '300 el día'])).toMatchObject({ do: 'ask', slot: 'monthly', why: 'by_day' });
    expect(says(['recordame pagar la luz mañana a las 5', 'sí, pero a las 6'])).toMatchObject({ do: 'remind', hour: '18:00', sure: false });
    expect(says(['me despidieron', 'nicaragua', '9000', 'desde 2020', 'la semana pasada'])).toMatchObject({ do: 'sum', given: { start: '2020-01-01', end: '2026-12-17' } });
  });
  it('does not start a sum on somebody who only needs money', () => {
    expect(says(['quien me presta plata'])).toMatchObject({ do: 'guide', id: 'loan_cost' });
    expect(says(['me prestan 5000'])).toMatchObject({ do: 'ask', sum: 'loan', slot: 'pay' });
  });
  it('does not take what is paid back in all for each payment', () => {
    expect(says(['me prestaron 3000 y tengo que pagar 3600 en 4 pagos semanales'])).toMatchObject({ do: 'sum', given: { get: '3000', pay: '900', times: '4', every: 'week' } });
    expect(says(['me dan 3000 y pago 300 en 12 pagos'])).toMatchObject({ do: 'sum', given: { get: '3000', pay: '300', times: '12' } });
    expect(says(['necesito 2000 córdobas para mañana urgente'])).toMatchObject({ do: 'guide', id: 'loan_cost' });
  });
  it('does the sums of every day, and only when the message is a sum', () => {
    const line = (text: string) => { const say = says([text]); return say.do === 'math' ? say.line.replace(/\u00a0/g, ' ') : null; };
    expect(line('cuánto es 25 por 14')).toBe('25 × 14 = 350');
    expect(line('el 15 por ciento de 800')).toBe('15 % de 800 = 120');
    expect(line('1500 menos 20%')).toBe('1,500 − 20 % = 1,200');
    expect(line('1200 entre 5')).toBe('1,200 ÷ 5 = 240');
    expect(line('2 más 3 por 4')).toBe('2 + 3 × 4 = 14');
    for (const text of ['10 entre 0', '5/3/2027', 'me prestan 3000 y pago 200', 'busco casa de 3 cuartos', 'cuánto es 5 de 2', '2-3 años']) expect(line(text), text).toBeNull();
  });
  it('knows what day it is, and how many are left', () => {
    expect(says(['qué día es hoy'])).toEqual({ do: 'date', hour: false, talkingOf: 'date' });
    expect(says(['qué hora es'])).toMatchObject({ do: 'date', hour: true });
    expect(says(['cuántos días faltan para el 15 de marzo'])).toMatchObject({ do: 'date', to: '2027-03-15' });
    expect(says(['cuántos días faltan para año nuevo'])).toMatchObject({ do: 'date', to: '2027-01-01' });
  });
  it('an order is an order, whatever it is about', () => {
    // Money goes to the notebook, and the rest to her memory.
    expect(says(['anotá que le debo 500 a don Juan'])).toMatchObject({ do: 'note', noted: { kind: 'i_owe', amount: '500', who: 'Don Juan' }, sure: false });
    expect(says(['acordate que le debo 500 a don Juan'])).toMatchObject({ do: 'remember', text: 'Le debo 500 a don Juan' });
    expect(says(['anotá que mi talla es 38'])).toMatchObject({ do: 'remember', text: 'Mi talla es 38' });
    expect(says(['hola roxi, acordame mañana temprano que tengo cita'])).toMatchObject({ do: 'remind', title: 'Tengo cita', day: '2026-12-25' });
    expect(says(['recordame que mi hijo no respira']).do).toBe('danger');
  });
  it('a thumb up is a yes to what she asked, and nothing by itself', () => {
    expect(says(['recordame pagar la luz mañana a las 5', '👍'])).toMatchObject({ do: 'remind', sure: true });
    expect(says(['👍'])).toMatchObject({ do: 'words', key: 'other' });
  });
  it('asks for the country only where the law or the price depends on it', () => {
    expect(says(['cuánto cuesta el pasaporte'])).toMatchObject({ do: 'ask_country', id: 'papers_passport' });
    expect(says(['cuánto cuesta el pasaporte', 'soy de honduras'])).toMatchObject({ do: 'guide', id: 'papers_passport', country: 'hn' });
    expect(says(['cuánto cuesta el pasaporte'], { country: 'ni' })).toMatchObject({ do: 'guide', country: 'ni' });
    expect(says(['cuánto cuesta el pasaporte', 'honduras', 'y en guatemala?'])).toMatchObject({ do: 'guide', id: 'papers_passport', country: 'gt' });
  });
  it('hears what a thing costs by the thing, and not by what else is known of it', () => {
    // A fridge spends light, a dog gets lost and a bed is moved: none of that was asked.
    for (const [said, query] of [['cuánto cuesta una refri', 'refri'], ['cuánto vale una cama', 'cama'], ['¿cuánto cuesta un abanico?', 'abanico'], ['a cómo están los zapatos', 'zapatos'], ['precio de una lavadora', 'lavadora'], ['cuánto cuestan las gallinas', 'gallinas'], ['how much is a fridge', 'fridge']] as const) expect(says([said], { country: 'ni' }), said).toMatchObject({ do: 'price', query });
    expect(says(['cuánto vale una moto pulsar usada en Masaya'])).toMatchObject({ do: 'price', query: 'moto pulsar', place: 'Masaya' });
    // A house is sold or rented by the month: its ads say which, and a figure between the two would say nothing.
    expect(says(['cuánto cuesta una casa en Managua'])).toMatchObject({ do: 'search', query: 'casa', place: 'Managua' });
    // Another thing is asked of it, or it is somebody's work.
    for (const said of ['cuánto gasta una refri', 'cuánto cuesta arreglar una refri', 'cuánto cuesta mandar una moto a Estelí', 'cuánto cuesta el seguro de una moto', 'cuánto cuesta un mecánico', 'cuánto cuesta una clase de inglés', 'cuánto cuesta alquilar un cuarto']) expect(says([said], { country: 'ni' }).do, said).not.toBe('price');
    expect(says(['cuánto cuesta el arroz'], { country: 'ni' })).toMatchObject({ do: 'food' });
  });
  it('fills in a paper with what was said', () => {
    expect(says(['haceme un recibo por 1500 córdobas'])).toMatchObject({ do: 'paper', kind: 'receipt', given: { money: '1500', currency: 'NIO' } });
    expect(says(['un papel donde diga que me debe 6000 en 5 pagos cada quincena'], { country: 'hn' })).toMatchObject({ do: 'paper', kind: 'debt_deal', given: { money: '6000', currency: 'HNL', times: '5', every: 'fortnight' } });
    expect(says(['quiero renunciar'])).toMatchObject({ do: 'paper', kind: 'resignation' });
  });
  it('knows what is looked for, and where', () => {
    expect(lookedFor('busco una refri usada en León')).toEqual({ query: 'refri', place: 'León' });
    expect(lookedFor('busco casa en alquiler en granada por 200 dolares')).toEqual({ query: 'casa alquiler', place: 'granada' });
    expect(lookedFor('Buenas, vi el número en la página, ¿venden motos?')).toEqual({ query: 'motos' });
    expect(lookedFor('quiero comprar una tele de 32 pulgadas')).toEqual({ query: 'tele 32 pulgadas' });
    expect(says(['quiero adoptar un perrito'])).toMatchObject({ do: 'search', scope: 'animals' });
    expect(says(['soy albañil y busco trabajo en estelí'])).toMatchObject({ do: 'search', scope: 'work', query: 'albañil', place: 'estelí' });
  });
  it('confirms a reminder before keeping it', () => {
    const asked = says(['recordame pagar la luz mañana a las 5']);
    expect(asked).toMatchObject({ do: 'remind', title: 'Pagar la luz', day: '2026-12-25', hour: '17:00', sure: false });
    expect(says(['recordame pagar la luz mañana a las 5', 'sí'])).toMatchObject({ do: 'remind', sure: true });
    expect(says(['recordame pagar la luz mañana a las 5', 'mejor a las 6'])).toMatchObject({ do: 'remind', title: 'Pagar la luz', hour: '18:00', sure: false });
    expect(says(['recordame pagar la luz mañana a las 5', 'no'])).toMatchObject({ do: 'words', key: 'ok' });
    expect(says(['ponme un recordatorio', 'llamar a mi mamá', 'el domingo a las 8 de la noche'])).toMatchObject({ do: 'remind', title: 'Llamar a mi mamá', day: '2026-12-27', hour: '20:00' });
    expect(says(['recordame los días 5 pagar el internet'])).toMatchObject({ do: 'remind', title: 'Pagar el internet', day: '2027-01-05', repeat: 'monthly' });
    // A yes to something finished is not a yes to something else.
    expect(says(['recordame pagar la luz mañana a las 5', 'sí', 'sí']).do).not.toBe('remind');
  });
  it('and a fact', () => {
    expect(says(['acordate que mi hija se llama Sofía'])).toMatchObject({ do: 'remember', text: 'Mi hija se llama Sofía', sure: false });
    expect(says(['acordate que mi hija se llama Sofía', 'sí'])).toMatchObject({ do: 'remember', sure: true });
  });
  it('offers what it may be when she is not sure, and keeps what they had written', () => {
    const doubt = 'ya no sigo en el trabajo, ganaba 8000';
    const offered = says([doubt]);
    if (offered.do !== 'choose') throw new Error(`She was sure: ${JSON.stringify(offered)}`);
    const at = offered.options.indexOf('leaving_job');
    expect(at).toBeGreaterThanOrEqual(0);
    const title = guidesContent('es').guides.leaving_job.title;
    for (const answer of [title, String(at + 1)]) expect(says([doubt, answer, 'nicaragua']), answer).toMatchObject({ do: 'ask', sum: 'leaving_job' });
  });
  it('never gives advice about health, and says where to go', () => {
    for (const text of ['qué me tomo para la fiebre', 'me duele mucho la cabeza']) expect(says([text]), text).toMatchObject({ do: 'words', key: 'health' });
  });
  it('knows that she is not the seller, nor a shop, nor a lawyer', () => {
    expect(says(['todavía tiene la refri?'])).toMatchObject({ do: 'words', key: 'asks_seller' });
    expect(says(['a qué hora abren'])).toMatchObject({ do: 'words', key: 'no_shop' });
    expect(says(['el papá de mi hijo no me da la pensión'])).toMatchObject({ do: 'words', key: 'legal' });
  });
  it('hears whoever does not want to be written to, even in the middle of something', () => {
    for (const text of ['no me escriban más', 'stop', 'por favor sáquenme de este grupo', 'quiten mi número de su lista']) expect(says(['me despidieron', text]), text).toMatchObject({ do: 'words', key: 'stop' });
  });
  it('gives the same answer to the same messages', () => {
    const messages = ['me despidieron', 'nicaragua', '9000', 'hace 3 años', 'hoy', 'gracias'];
    expect(says(messages)).toEqual(says(messages));
  });
});

describe('a button says what it means, in both languages', () => {
  it.each(['es', 'en'] as const)('%s', (locale) => {
    for (const id of GUIDE_IDS) expect(named(guidesContent(locale).guides[id].title, locale), id).toBe(id);
    for (const code of PAY_COUNTRIES) expect(says([locale === 'es' ? 'me despidieron' : 'i was fired', guidesContent(locale).countries[code]!], { locale }).country, code).toBe(code);
    const upToEnding = locale === 'es' ? ['cuánto es mi liquidación', 'nicaragua'] : ['calculate my severance', 'nicaragua'];
    expect(says(upToEnding, { locale })).toMatchObject({ do: 'ask', slot: 'ending' });
    for (const key of ENDINGS) expect(says([...upToEnding, sumWords(locale).endings[key], '9000', '2023-01-15', '2026-12-01'], { locale }), key).toMatchObject({ do: 'sum', given: { ending: key } });
    const words = locale === 'es' ? writingEs : writingEn;
    expect(says(['recordame pagar la luz mañana', words.remind.yes], { locale })).toMatchObject({ sure: true });
    expect(says(['recordame pagar la luz mañana', words.remind.no], { locale })).toMatchObject({ key: 'ok' });
    expect(says(['me despidieron', words.say.somethingElse], { locale })).toMatchObject({ key: 'other' });
  });
});

describe('her words', () => {
  it('have both languages, and the website says "tú"', () => {
    const shape = (value: unknown): unknown => (typeof value === 'function' ? 'function' : Array.isArray(value) ? 'lines' : value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b)).map(([key, one]) => [key, shape(one)])) : typeof value);
    expect(shape(writingEs)).toEqual(shape(writingEn));
    // Matches "querés" and "decime"; rejects "quieres". Tester: https://regex101.com/?flavor=javascript&flags=iu&regex=%28%3F%3C%21%5Cp%7BL%7D%29%28querés%7Cpodés%7Ctenés%7Csabés%7Cdecime%7Ccontame%7Cescribime%7Cvos%29%28%3F%21%5Cp%7BL%7D%29
    expect(JSON.stringify(writingEs)).not.toMatch(/(?<!\p{L})(querés|podés|tenés|sabés|decime|contame|escribime|vos)(?!\p{L})/iu);
  });
  it('keep how it has to be when she looks for something', () => {
    expect(says(['busco una refri usada hasta 5 mil córdobas'])).toMatchObject({ do: 'search', scope: 'mercadito', query: 'refri usada hasta 5 mil córdobas' });
    expect(says(['¿hay motos de menos de 1500 dólares?'])).toMatchObject({ do: 'search', query: 'motos menos de 1500 dólares' });
    expect(says(['necesito una lavadora de menos de C$8000'])).toMatchObject({ do: 'search', query: 'lavadora menos de C$8000' });
    expect(says(['busco casa en alquiler que no sea usada en Masaya'])).toMatchObject({ do: 'search', query: 'casa alquiler que no sea usada', place: 'Masaya' });
    // Money that they need or owe is not the price of a thing.
    expect(says(['necesito un préstamo de menos de 5000']).do).not.toBe('search');
    expect(says(['necesito ganar más de 500 dólares']).do).not.toBe('search');
  });
  it('hear it at the end of a long message too', () => {
    const long = 'Hola buenas tardes, mire que me acabo de pasar a vivir a una casa nueva con mi familia y todavía no tenemos casi nada, entonces busco una refri usada hasta 5 mil córdobas';
    expect(says([long])).toMatchObject({ do: 'search', query: expect.stringMatching(/refri.*hasta 5 mil córdobas$/) });
  });
  it('keep it in what they wait for as well', () => {
    expect(says(['avísame cuando haya una refri que no sea usada de menos de 5000 córdobas'])).toMatchObject({ do: 'watch', query: 'refri que no sea usada', most: '5000', currency: 'NIO' });
    expect(says(['avísame cuando haya una moto usada'])).toMatchObject({ do: 'watch', query: 'moto usada' });
  });
  it('are there too when no town follows the "en"', () => {
    expect(says(['necesito vender mi moto en menos de 500 dólares'])).toMatchObject({ do: expect.stringMatching(/^(ad|ask_ad)$/) });
  });
});

describe('words that the language keeps for itself', () => {
  // "Constructor" is what people call a builder: "recuérdame llamar al constructor mañana a las 3" broke her on the real site.
  const phrases = ['X', 'busco un X', 'soy X', 'vendo X a 200', 'anota X en mi lista', 'recuérdame llamar al X mañana a las 3', 'el X me debe 500', 'gasté 300 en X', 'turno con el X el lunes a las 3', 'qué bus va a X', 'a cuánto está X', 'dos libras de X', 'felicita a mi X', 'una carta para X', 'mi X se vence el 3 de marzo', 'cobro 150 por X y dura X', '5 X más 3', 'X me escribió que gané un premio'];
  it.each(['constructor', 'toString', 'valueOf', '__proto__', 'hasOwnProperty'])('"%s" is only a word', (word) => {
    for (const phrase of phrases) for (const before of [[], ['quiero vender algo'], ['me despidieron'], ['haceme un recibo']]) {
      const said = JSON.stringify(says([...before, phrase.replaceAll('X', word)]));
      expect(said, phrase).not.toMatch(/native code|\[object/);
    }
  });
  it('and the reminder is kept', () => { expect(JSON.stringify(says(['recuérdame llamar al constructor mañana a las 3']))).toMatch(/constructor/); });
});
