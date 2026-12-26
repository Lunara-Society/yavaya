import { describe, expect, it } from 'vitest';
import { returnWords } from '@/i18n/returning';
import { PAY_COUNTRIES } from '@/server/domains/roxi/guides/pay';
import { RETURN_COUNTRIES, RETURN_FOUND, RETURN_IDS, RETURN_READ, RETURN_STEPS, RETURN_WHEN, stepsIn, stillNews } from '@/server/domains/roxi/guides/returning';
import { INTENTS, PHRASES } from '@/server/domains/roxi/writing/intents';
import { answerReturn, RETURN_PAGE } from '@/server/domains/roxi/writing/reply-returning';
import { homeIn, returnIn } from '@/server/domains/roxi/writing/returning';
import { talk } from '@/server/domains/roxi/writing/talk';
import { ASKED, ASKED_FOR_REAL, ASKED_LAST, ASKED_LATER, NOT_A_GUIDE } from '../fixtures/roxi-everyday';

const NOW = new Date('2026-12-26T15:00:00Z');
const es = returnWords('es');
const told = (...turns: string[]) => {
  const say = talk(turns, { locale: 'es', today: NOW, place: 'web' }) as { do: string; topic?: string; waits?: true; country?: string };
  return [say.do, say.topic, say.country, say.waits ?? false];
};

describe('the steps of whoever came back (docs/roxi/RETURN.md)', () => {
  it('has a page behind every step, and never a telephone without digits', () => {
    for (const id of RETURN_IDS) {
      const { sources, phones, whatsapp, web } = RETURN_STEPS[id];
      expect(sources.length, id).toBeGreaterThan(0);
      for (const one of [...sources, ...(web ? [web] : []), ...(whatsapp ? [whatsapp.link] : [])]) expect(one.startsWith('https://') && Boolean(new URL(one)), `${id} ${one}`).toBe(true);
      // A telephone: digits and dashes. Matches "2411-2412" and "079"; rejects "llama". Tester: https://regex101.com/?flavor=javascript&regex=%5E%5B%5Cd-%5D%7B3%2C%7D%24
      for (const phone of phones ?? []) expect(phone, id).toMatch(/^[\d-]{3,}$/);
    }
    expect(RETURN_READ <= new Date().toISOString().slice(0, 10)).toBe(true);
  });
  it('says the same numbers in both languages, and what may have changed in both', () => {
    // Every number of a text. Matches "2,500" and "10.31"; rejects "DUI". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%5Cd%5B%5Cd.%2C%5D*
    const numbers = (text: string) => new Set((text.match(/\d[\d.,]*/g) ?? []).map((one) => one.replace(/\D/g, '')));
    for (const id of RETURN_IDS) {
      const [a, b] = [es.steps[id], returnWords('en').steps[id]];
      expect(numbers(b.what), id).toEqual(numbers(a.what));
      expect(numbers(b.know ?? ''), id).toEqual(numbers(a.know ?? ''));
      expect(Boolean(a.know), id).toBe(Boolean(RETURN_STEPS[id].knowUntil));
    }
  });
  it('has the first day, the week and the month where it says that it has them, and what stayed there for all', () => {
    for (const country of PAY_COUNTRIES) {
      for (const when of RETURN_WHEN) expect(stepsIn(country, when).length > 0, `${country} ${when}`).toBe(when === 'there' || RETURN_FOUND[country] === 'steps');
      expect(RETURN_COUNTRIES).toContain(country);
    }
  });
  it('sends whoever wants to go back to a lawyer', () => {
    expect(es.steps.us_back.what).toContain('abogado');
    expect(returnWords('en').steps.us_back.what).toContain('lawyer');
  });
  it('never promises it, and never says that a paper is quick', () => {
    for (const locale of ['es', 'en'] as const) for (const id of RETURN_IDS) expect(Object.values(returnWords(locale).steps[id]).join(' '), id).not.toMatch(/garantiza|seguro que|te van a pagar|guarantee|you will be paid/i);
  });
});

describe('where they came back to', () => {
  it.each([
    ['me deportaron de México a Honduras', 'hn'], ['me deportaron de Estados Unidos', null], ['me deportaron, soy de Guatemala', 'gt'], ['regresé de Estados Unidos a El Salvador', 'sv'], ['me regresaron desde México y estoy en Guatemala', 'gt'],
    ['vengo de los Estados Unidos', null], ['i was deported from the United States to Mexico', 'mx'], ['i am from Honduras and i was deported', 'hn'], ['me deportaron a Nicaragua', 'ni'],
  ])('"%s"', (text, country) => { expect(homeIn(text).home).toBe(country); });
});

describe('asking Roxi', () => {
  it('asks for the country and nothing else, and goes on with it', () => {
    expect(told('me deportaron, ¿qué hago?')).toEqual(['return', undefined, undefined, false]);
    for (const country of RETURN_COUNTRIES) expect(told('me deportaron', { ni: 'Nicaragua', gt: 'Guatemala', sv: 'El Salvador', hn: 'Honduras', cr: 'Costa Rica', pa: 'Panamá', mx: 'México' }[country])).toEqual(['return', undefined, country, false]);
    expect(told('me deportaron', 'Honduras', es.ask.papers!)).toEqual(['return', 'papers', 'hn', false]);
    expect(told('me deportaron', 'Honduras', es.ask.papers!, es.ask.wages!)).toEqual(['return', 'wages', 'hn', false]);
    expect(told('me deportaron', 'Honduras', es.ask.work!)).toEqual(['return', 'work', 'hn', false]);
    expect(told('me deportaron a Honduras', '¿y mis hijos en la escuela?')).toEqual(['return', 'school', 'hn', false]);
    expect(told('me deportaron a Honduras', '¿y en Guatemala?')).toEqual(['return', undefined, 'gt', false]);
  });
  it.each([
    ['Me deportaron ayer de Estados Unidos y estoy en Guatemala, no sé qué hacer', undefined, 'gt', false], ['soy deportado, ¿cómo saco mi DPI en Guatemala?', 'papers', 'gt', false], ['mi hermano viene deportado a El Salvador mañana', undefined, 'sv', true],
    ['deportaron a mi esposo, llega a Honduras', undefined, 'hn', true], ['volví a mi país después de 10 años', undefined, undefined, false], ['regresé de Estados Unidos y necesito trabajo en El Salvador', 'work', 'sv', false],
    ['quiero regresar a mi país, Nicaragua', undefined, 'ni', false], ['trabajé en Estados Unidos y no me pagaron', 'wages', undefined, false], ['me deportaron y mi patrón no me pagó las últimas dos semanas', 'wages', undefined, false],
    ['me deportaron y mis cosas se quedaron con ICE', 'things', undefined, false], ['migración me quitó mi mochila y no me la devolvieron', 'things', undefined, false], ['la migra agarró a mi hijo, ¿cómo lo encuentro?', 'find', undefined, true],
    ['ICE detuvo a mi esposo y no sé dónde está', 'find', undefined, true], ['¿puedo volver a Estados Unidos después de una deportación?', 'back', undefined, false], ['¿qué ayuda hay para deportados en México?', undefined, 'mx', false],
    ['¿es cierto lo del bono para los deportados en Honduras?', 'money', 'hn', false], ['i was deported to Honduras, what do i do', undefined, 'hn', false], ['my brother was deported to Guatemala', undefined, 'gt', true], ['i worked in the United States and they never paid me', 'wages', undefined, false],
  ])('understands "%s"', (text, topic, country, waits) => { expect(told(text)).toEqual(['return', topic, country, waits]); });
  // Written as people write, before looking at the rules again (docs/roxi/RETURN.md).
  it.each([
    ['me sacaron de estados unidos hoy llegue a san pedro sula sin nada', undefined, 'hn', false], ['estoy en el aeropuerto de guatemala me acaban de bajar del avion de deportados', undefined, 'gt', false], ['a mi hermano lo mandan de regreso a honduras el viernes', undefined, 'hn', true],
    ['regrese a el salvador despues de 15 años en houston como saco el dui', 'papers', 'sv', false], ['me quedaron debiendo 2 semanas en texas', 'wages', undefined, false], ['mi esposo esta en un centro de detencion en texas', 'find', undefined, true], ['como busco a alguien en ice', 'find', undefined, true],
    ['me quitaron mi pasaporte en migracion como lo recupero', 'things', undefined, false], ['programa mexico te abraza', undefined, 'mx', false], ['tarjeta bienestar paisano', 'money', 'mx', false], ['plan retorno al hogar', undefined, 'gt', false], ['volvi de españa a nicaragua', undefined, 'ni', false],
    ['me regresaron de panama', undefined, undefined, false], ['me agarro ice y me mandaron para mexico', undefined, 'mx', false], ['hermana me regrese de los estados por mi cuenta', undefined, undefined, false], ['firme la salida voluntaria', undefined, undefined, false],
    ['me devolvieron en la frontera de mexico, soy hondureño', undefined, 'hn', false],
    ['mis hijos son americanos y nos vinimos para honduras, como los meto a la escuela', 'school', 'hn', false],
  ])('and "%s"', (text, topic, country, waits) => { expect(told(text)).toEqual(['return', topic, country, waits]); });
  it('never comes before a life in danger, nor before a reminder', () => {
    expect(told('me deportaron y ya no quiero vivir')[0]).toBe('danger');
    expect(told('recuérdame llamar a mi hermano deportado mañana a las 3')[0]).toBe('remind');
  });
  it('leaves a fraud, a fear and an arrest to who they belong to', () => {
    for (const text of ['me piden 500 dólares o deportan a mi hijo', 'tengo miedo de que me deporten', '¿cómo evito que me deporten?', 'la policía detuvo a mi hijo', 'me deben 300 córdobas', 'no me pagaron el aguinaldo', 'mi mochila se quedó en el bus', 'quiero hacer deporte', 'vendo ropa deportiva', 'el ICE me cobró mucho este mes', 'quiero volver a estudiar', 'mi hija regresó de la escuela', 'quiero irme a Estados Unidos', '¿cuánto cuesta mandar dinero desde Estados Unidos?', 'vengo de esteli y busco cuarto en managua', 'la señora washington me debe 200', 'vivo en la florida, managua, busco cuarto', 'me regresaron el dinero', 'el bus de regreso a leon a que hora sale', 'busco taxi de vuelta a managua', 'me echaron del trabajo', 'trabajé cuatro años y me sacaron ayer, ganaba 9 mil córdobas', 'me echaron del trabajo en Managua, ¿cuánto me toca?', 'me sacaron de la casa en Tegucigalpa', 'a mi hijo lo sacaron de la escuela en Guatemala', 'me echaron de un restaurante en Miami', 'busco taxi de vuelta a Managua para mi hijo', 'me devolvieron el pasaje en Honduras', 'busco a alguien que me cuide a mi hijo', 'mi hermano regresa de estados unidos en diciembre, que le preparo', 'quiero regresar un producto', 'me vine a managua y no conozco a nadie', 'vendo un celular traido de estados unidos', 'busco trabajo en estados unidos', 'cuanto cuesta el pasaporte en migracion guatemala']) expect(told(text)[0], text).not.toBe('return');
  });
  it('takes nothing of her other skills', () => {
    const others = [...INTENTS.flatMap((what) => PHRASES[what]!.split('|')), ...[ASKED, ASKED_LATER, ASKED_LAST, ASKED_FOR_REAL].flatMap((all) => all.map(([text]) => text)), ...NOT_A_GUIDE];
    expect(others.length).toBeGreaterThan(2000);
    expect(others.filter((text) => returnIn(text, null, es.ask))).toEqual([]);
  });
});

describe('what she answers', () => {
  it('tells the first day, warns, and offers the rest', () => {
    const { lines, facts, small, links, chips } = answerReturn({ country: 'gt' }, 'es', NOW);
    expect(lines).toEqual([es.welcome, es.care]);
    expect(facts!.map(({ title }) => title)).toEqual(['Al bajar del avión']);
    expect(facts![0]!.phones).toEqual([{ label: 'Llamar', number: '2411-2412' }, { label: 'WhatsApp', number: '4214-3566', link: 'https://wa.me/50242143566' }]);
    expect(small).toMatch(/estafa.*25 de diciembre de 2026/);
    expect(links).toEqual([{ label: es.all('Guatemala'), href: `${RETURN_PAGE}?pais=gt` }]);
    expect(chips).toEqual([es.ask.papers, es.ask.work, es.ask.wages, es.ask.things, es.ask.find]);
  });
  it('tells whoever left something in the United States without asking for a country', () => {
    const { facts, chips } = answerReturn({ topic: 'wages' }, 'es', NOW);
    expect(facts![0]).toMatchObject({ title: 'El trabajo que no te pagaron', phones: [{ number: '1-866-487-9243' }] });
    expect(chips).not.toContain(es.ask.wages);
    expect(answerReturn({}, 'es', NOW).chips).toHaveLength(PAY_COUNTRIES.length);
  });
  it('says plainly where there is nothing, or nothing about that', () => {
    const { lines, facts, links } = answerReturn({ country: 'ni' }, 'es', NOW);
    expect(facts).toBeUndefined();
    expect(lines[1]).toContain('no encontré ningún programa');
    expect(links.map(({ href }) => href)).toEqual(['/roxi/guias/papers_id?pais=ni', '/hoy', `${RETURN_PAGE}?pais=ni`]);
    expect(answerReturn({ country: 'cr' }, 'es', NOW).lines[1]).toContain('no quiero inventarlo');
    expect(answerReturn({ country: 'sv', topic: 'money' }, 'es', NOW).lines).toEqual([es.notThis('El Salvador')]);
  });
  it('stops saying what was news when its day passes', () => {
    const lines = (now: string) => answerReturn({ country: 'hn', topic: 'money' }, 'es', new Date(now)).facts![0]!.lines.join(' ');
    expect(lines('2026-12-26T12:00:00Z')).toContain('15 de diciembre de 2026');
    expect(lines('2027-06-01T12:00:00Z')).not.toContain('15 de diciembre de 2026');
    expect(stillNews(RETURN_STEPS.sv_dui, new Date('2040-01-01'))).toBe(true);
  });
});
