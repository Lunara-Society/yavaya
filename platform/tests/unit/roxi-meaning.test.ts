import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Lesson } from '@/server/domains/roxi/school/lesson';
import { bookOf } from '@/server/domains/roxi/school/match';
import { withMoreAsks } from '@/server/domains/roxi/school/more-asks';
import { IS_IT_THIS, meant } from '@/server/domains/roxi/school/nearest';
import { OURS } from '@/server/domains/roxi/school/ours';
import { play } from '@/server/domains/roxi/school/play';
import { aboutTheBody, talkWithCare } from '@/server/domains/roxi/writing/care';
import { INTENTS, PHRASES } from '@/server/domains/roxi/writing/intents';
import { bodyIn, meaningOf, nearness, shelfOf } from '@/server/domains/roxi/writing/meaning';
import { talk } from '@/server/domains/roxi/writing/talk';
import { OF_A_BODY, OF_A_BODY_LAST, OF_SOMETHING_ELSE, OF_SOMETHING_ELSE_LAST } from '../fixtures/roxi-care-asked';
import { ASKED, ASKED_FOR_REAL, ASKED_LAST, ASKED_LATER } from '../fixtures/roxi-everyday';
import { ASKED_OF_LESSONS, ASKED_OF_LESSONS_LAST, OF_NO_LESSON, TAUGHT } from '../fixtures/roxi-lessons-asked';

/** docs/roxi/WRITING.md says how these numbers were measured. They may go up. */
const about = { locale: 'es', today: new Date('2026-12-31T00:00:00Z'), place: 'web' } as const;
const near = (a: string, b: string): number => nearness(meaningOf(a)!, meaningOf(b)!);
const share = (all: readonly string[], is: (text: string) => boolean): number => all.filter(is).length / all.length;

describe('what words mean', () => {
  it('knows that two words are the same thing, in our countries too', () => {
    for (const [a, b] of [['pisto', 'dinero'], ['chamba', 'trabajo'], ['pulpería', 'tienda'], ['ropero', 'mueble'], ['celular', 'teléfono'], ['afiche', 'cartel']]) expect(near(a!, b!), `${a} ${b}`).toBeGreaterThan(0.4);
    for (const [a, b] of [['pisto', 'ventana'], ['chamba', 'sopa'], ['ropero', 'maestra']]) expect(near(a!, b!), `${a} ${b}`).toBeLessThan(0.25);
  });
  it('is not thrown off by how somebody writes', () => {
    for (const [a, b] of [['nesesito aser una karta pa mi gefe', 'necesito hacer una carta para mi jefe'], ['kiero mandarsela en papelitos', 'quiero mandársela en papelitos'], ['CORTINAS nuevas', 'cortina nueva']]) expect(near(a!, b!), a).toBeGreaterThan(0.85);
  });
  it('knows when it does not know: a word that she never met is not left out as if it said nothing', () => {
    expect(near('tengo xyzabcd', 'tengo')).toBeLessThan(0.8);
    expect(meaningOf('xyzabcd qwrtpsd')).toBeNull();
    expect(meaningOf('')).toBeNull();
    expect(bodyIn('')).toBe(0);
  });
  it('keeps many of them in little room, almost as they were', () => {
    const texts = ['medir la pared', 'hacer un pastel', 'xyzabcd'];
    const all = shelfOf(texts)(meaningOf('medir la pared del cuarto')!);
    expect(all[0]!).toBeCloseTo(near('medir la pared', 'medir la pared del cuarto'), 1);
    expect(all[0]!).toBeGreaterThan(all[1]!);
    expect(all[2]!).toBe(0);
  });
});

describe('reaching a lesson in other words', () => {
  /** Only by their names, and with the ways of asking that the team added: those of the teacher are not here. */
  const shelf = bookOf<Lesson>(Object.entries(TAUGHT).flatMap(([group, all]) => all.map((title, i): Lesson => OURS.find((one) => one.title === title) ?? { kind: 'answer', slug: `${group}-${i}`, title, group: group as Lesson['group'], asks: [], lines: ['x'] })).map(withMoreAsks));
  const answers = (text: string): string | null => { const { now } = play(shelf, [text], (upTo) => talkWithCare(upTo, about)); return now && 'lesson' in now ? now.lesson.title : null; };

  /** `shown`: put before them, to be pressed. */
  const exam = (questions: typeof ASKED_OF_LESSONS) => {
    const got = questions.map(([text, wanted]) => ({ text, wanted, now: answers(text) }));
    const wrong = got.filter(({ now, wanted }) => now && now !== wanted).map(({ text, now }) => `${text} → ${now}`);
    const shown = got.filter(({ text, wanted, now }) => { const { near: all, score, over } = meant(shelf, text); return !now && all.some(({ title }) => title === wanted) && (['lost', 'choose'].includes(talkWithCare([text], about).do) || (over >= 0 && score >= IS_IT_THIS)); }).length;
    return { right: got.filter(({ now, wanted }) => now === wanted).length, shown, wrong };
  };
  it('goes to it, or puts it before them, for half of what people ask, and hardly ever to another', () => {
    const [first, last] = [exam(ASKED_OF_LESSONS), exam(ASKED_OF_LESSONS_LAST)];
    expect(first.wrong.length, first.wrong.join('\n')).toBeLessThanOrEqual(1);
    expect(first.right).toBeGreaterThanOrEqual(13);
    expect(first.right + first.shown).toBeGreaterThanOrEqual(84);
    // By words alone, not one of these forty was reached.
    expect(last.wrong.length, last.wrong.join('\n')).toBeLessThanOrEqual(3);
    expect(last.right).toBeGreaterThanOrEqual(10);
    expect(last.right + last.shown).toBeGreaterThanOrEqual(19);
  });
  it('takes nothing of what she does by herself, except what a recipe writes and a guide only explains', () => {
    const taken = [ASKED, ASKED_LATER, ASKED_LAST, ASKED_FOR_REAL].flat().map((one) => String(one[0])).flatMap((text) => { const now = answers(text); return now ? [now] : []; });
    for (const title of taken) expect(['Pedir disculpas de verdad', 'Pedir permiso en el trabajo', 'Palabras para una boda, unos quince o un cumpleaños']).toContain(title);
    expect(taken.length).toBeLessThanOrEqual(4);
  });
  it('answers with no lesson what is of none', () => {
    for (const text of OF_NO_LESSON) expect(answers(text), text).toBeNull();
  });
  it('answers in a moment with the school full', () => {
    const full = bookOf<Lesson>(Array.from({ length: 3_000 }, (_, i) => { const [text] = ASKED_OF_LESSONS[i % ASKED_OF_LESSONS.length]!; return { kind: 'answer', slug: `f-${i}`, title: `${text} ${i}`, group: 'study', asks: Array.from({ length: 10 }, (_, k) => `${OF_NO_LESSON[(i + k) % OF_NO_LESSON.length]} ${text}`), lines: ['x'] }; }));
    full.means('para que haga su sitio');
    const from = performance.now();
    for (const [text] of ASKED_OF_LESSONS.slice(0, 20)) meant(full, text);
    expect((performance.now() - from) / 20).toBeLessThan(80);
  });
});

describe('somebody who tells of their body', () => {
  const isIt = (text: string): boolean => { const say = talkWithCare([text], about); return say.do === 'danger' || (say.do === 'words' && say.key === 'health'); };
  it('is told who can help, in almost every way of saying it', () => {
    expect(share(OF_A_BODY, isIt)).toBeGreaterThanOrEqual(0.95);
    expect(share(OF_A_BODY_LAST, isIt)).toBeGreaterThanOrEqual(0.8);
    for (const text of ['me mordió un perro', 'tengo un bulto en el seno', 'se me sube la presión', 'el bebé no quiere mamar', 'me duele al orinar', 'dejé de tomar las pastillas de la presión']) expect(isIt(text), text).toBe(true);
  });
  it('and whoever speaks of something else is not sent to a doctor', () => {
    expect(share(OF_SOMETHING_ELSE, isIt)).toBeLessThanOrEqual(0.08);
    expect(share(OF_SOMETHING_ELSE_LAST, isIt)).toBeLessThanOrEqual(0.13);
    const names = Object.values(TAUGHT).flat();
    expect(names.filter(aboutTheBody)).toEqual([]);
    expect(share([...names, ...ASKED_OF_LESSONS.map(([text]) => text)], isIt)).toBe(0);
    const care = ['health', 'emergency', 'violence', 'self_harm', 'company'];
    for (const [text, ...wanted] of [ASKED, ASKED_LATER, ASKED_LAST, ASKED_FOR_REAL].flat()) if (!wanted.some((what) => care.includes(String(what)))) expect(isIt(String(text)), String(text)).toBe(false);
  });
  it('somebody who is sad is listened to, and not sent to a doctor for speaking of their mother', () => {
    for (const text of ['murió mi abuela', 'falleció mi papá ayer', 'extraño a mi hijo que está lejos', 'me siento mal de ánimo', 'me hace falta mi mamá', 'me siento vacía', 'me siento culpable', 'tengo el corazón roto', 'me duele el alma', 'me dejó mi marido', 'mi esposo ya no me quiere', 'enterramos a mi abuelo ayer', 'me siento un fracaso', 'perdí mi embarazo', 'mi papá está agonizando']) expect(talkWithCare([text], about), text).toMatchObject({ do: 'guide', id: 'company' });
    // Whoever may hurt themselves is heard before anything else.
    for (const text of ['me quiero morir', 'no quiero vivir desde que murió mi mamá']) expect(talkWithCare([text], about), text).toMatchObject({ do: 'danger', what: 'self_harm' });
    // And an illness said by its name is one, however sad.
    for (const text of ['me siento muy débil', 'mi niña tiene piojos']) expect(isIt(text), text).toBe(true);
  });
  it('takes nothing of what she was taught to do', () => {
    const changed = INTENTS.flatMap((what) => PHRASES[what]!.split('|')).filter((text) => { const [before, now] = [talk([text], about), talkWithCare([text], about)]; return before.do !== now.do || JSON.stringify(before) !== JSON.stringify(now); });
    expect(changed).toEqual([]);
  });
  it('changes nothing of what is exact: a danger, a sum, a note', () => {
    for (const text of ['mi esposo me pega', 'no respira', 'cuánto es el 15 % de 800', 'gasté 300 en pastillas', 'recuérdame tomar la pastilla a las 8', 'quiero comprar una silla de ruedas']) expect(talkWithCare([text], about), text).toEqual(talk([text], about));
  });
});

describe('a number is not an emergency', () => {
  const danger = (text: string): boolean => talk([text], about).do === 'danger';
  it('nor is telling her their name', () => {
    for (const text of ['hay un número mal en la hoja', 'di un número equivocado', 'no encuentra el número de pieza', 'cambié de número', 'por llamada no se entiende el número de pedido', 'elige un número del 1 al 100', 'me llamo Raúl', 'cómo me llamo', 'hola, me llamo Pedro y tengo una pregunta']) expect(danger(text), text).toBe(false);
  });
  it('but whoever asks whom to call is told at once', () => {
    for (const text of ['a qué número llamo', 'número de la policía', 'cuál es el número de emergencia', 'dame el número de los bomberos', 'necesito el número de una ambulancia', 'a qué número llamo si hay un incendio', 'número de la cruz roja', 'me llamo Ana y mi hijo no respira']) expect(danger(text), text).toBe(true);
  });
});

describe('without the table', () => {
  afterEach(() => { vi.restoreAllMocks(); vi.resetModules(); });
  it('she understands by words alone, as she always did', async () => {
    vi.resetModules();
    vi.spyOn(process, 'cwd').mockReturnValue('/nowhere');
    const told = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const [{ meaningOf: none }, { talkWithCare: alone }, { play: goes }, { bookOf: made }] = await Promise.all([import('@/server/domains/roxi/writing/meaning'), import('@/server/domains/roxi/writing/care'), import('@/server/domains/roxi/school/play'), import('@/server/domains/roxi/school/match')]);
    expect(none('hola')).toBeNull();
    expect(alone(['tengo fiebre'], about)).toMatchObject({ do: 'words', key: 'health' });
    expect(alone(['me despidieron'], about)).toEqual(talk(['me despidieron'], about));
    expect(goes(made(OURS), ['necesito un guion para grabar un tiktok de mi tienda'], (upTo) => alone(upTo, about)).now).toMatchObject({ is: 'question', lesson: { slug: 'guion-de-video-para-vender' } });
    expect(told).toHaveBeenCalledTimes(1);
  });
});
