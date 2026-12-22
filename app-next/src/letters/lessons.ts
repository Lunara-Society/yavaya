import type { PictureName } from './pictures.ts';

/**
 * What is learned and in which order. The order is that of the workbook with which Guatemala's literacy committee (CONALFA)
 * teaches grown people, and so is the way: a word that means something, its syllables, its new letter, the letter's family,
 * and other words made of what is already known. docs/aprender/READING.md says where each thing comes from.
 *
 * Words are written in syllables: "de-do". A lesson never asks for a letter that was not learned before (lessons.test.ts).
 */
export type Lesson = {
  id: string;
  /** The word it begins with. */
  word: string;
  picture: PictureName;
  /** What is new in it: a letter, two that are one ("ch"), or how one sounds before some others ("ce"). */
  signs: readonly string[];
  /** What is written with the finger, in this order. */
  letters: readonly string[];
  /** The new letter with each vowel. */
  family: readonly string[];
  words: readonly string[];
  /** Something to read whole. */
  line: string;
};

const DROP = '-';
/** What stands between things in our own lists. Matches the space in "da de"; rejects "da-do". Tester: https://regex101.com/?flavor=javascript&regex=%5Cs%2B */
const SPACES = /\s+/;
const list = (text: string): string[] => text.split(SPACES).filter(Boolean);
export const partsOf = (word: string): string[] => word.split(DROP);
export const whole = (word: string): string => partsOf(word).join('');

const lesson = (word: string, picture: PictureName, signs: string, letters: string, family: string, words: string, line: string): Lesson => ({
  id: whole(word), word, picture, signs: list(signs), letters: list(letters), family: list(family), words: list(words), line,
});

/** The first lesson is only the vowels: each with a word that begins with it, which is heard and not yet read. */
export type Vowel = { letter: string; big: string; word: string; picture: PictureName };
export const VOWELS: readonly Vowel[] = [
  { letter: 'a', big: 'A', word: 'agua', picture: 'agua' },
  { letter: 'o', big: 'O', word: 'ojo', picture: 'ojo' },
  { letter: 'i', big: 'I', word: 'iglesia', picture: 'iglesia' },
  { letter: 'e', big: 'E', word: 'elote', picture: 'elote' },
  { letter: 'u', big: 'U', word: 'uva', picture: 'uva' },
];
export const VOWELS_ID = 'vocales';

export const LESSONS: readonly Lesson[] = [
  lesson('de-do', 'dedo', 'd', 'd D', 'da de di do du', 'da-do du-da de-do A-da', 'Dedo a dedo.'),
  lesson('o-la', 'ola', 'l', 'l L', 'la le li lo lu', 'la-do lo-do a-la da-le', 'Leo al lado de Delia.'),
  lesson('li-ma', 'lima', 'm', 'm M', 'ma me mi mo mu', 'ma-má a-mo me-dio mil', 'Mamá me da la lima.'),
  lesson('me-sa', 'mesa', 's', 's S', 'sa se si so su', 'sa-la so-lo seis sa-li-da', 'Salimos a las seis.'),
  lesson('so-pa', 'sopa', 'p', 'p P', 'pa pe pi po pu', 'pa-pá pe-so pi-la mil-pa', 'Papá sale a la milpa.'),
  lesson('lu-na', 'luna', 'n', 'n N', 'na ne ni no nu', 'ma-no pan na-da li-món', 'Ana pone pan en la mesa.'),
  lesson('bus', 'bus', 'b', 'b B', 'ba be bi bo bu', 'ba-na-no bue-no de-bo sá-ba-do', 'El bus sale el sábado.'),
  lesson('mo-to', 'moto', 't', 't T', 'ta te ti to tu', 'to-ma-te lis-to mi-nu-to pun-to', 'Tu moto está lista.'),
  lesson('ra-dio', 'radio', 'r', 'r R', 'ra re ri ro ru', 'ro-pa di-ne-ro puer-ta re-me-dio', 'El dinero es para el remedio.'),
  lesson('ca-sa', 'casa', 'c', 'c C', 'ca co cu', 'ca-ma co-mi-da ban-co mer-ca-do', 'El banco está al lado del mercado.'),
  lesson('co-ci-na', 'cocina', 'ce', '', 'ce ci', 'ce-na ci-ta cin-co me-di-ci-na', 'La cita es a las cinco.'),
  lesson('a-yu-da', 'ayuda', 'y', 'y Y', 'ya ye yi yo yu', 'yo ma-yo muy de-sa-yu-no', 'Yo pido ayuda.'),
  lesson('va-ca', 'vaca', 'v', 'v V', 'va ve vi vo vu', 'vi-da nue-ve ve-ci-no ven-ta', 'Mi vecino vende yuca.'),
  lesson('hos-pi-tal', 'hospital', 'h', 'h H', 'ha he hi ho hu', 'ho-ra hoy hue-vo her-ma-no', 'Hoy voy al hospital.'),
  lesson('ga-to', 'gato', 'g gue', 'g G', 'ga go gu gue gui', 'a-gua pa-go a-mi-go si-guien-te', 'El domingo pago el agua.'),
  lesson('lla-ve', 'llave', 'll', '', 'lla lle lli llo llu', 'ca-lle po-llo llu-via tor-ti-lla', 'La lluvia llena la pila.'),
  lesson('fir-ma', 'firma', 'f', 'f F', 'fa fe fi fo fu', 'ca-fé fa-mi-lia te-lé-fo-no far-ma-cia', 'Mi familia toma café.'),
  lesson('za-pa-to', 'zapato', 'z', 'z Z', 'za ze zi zo zu', 'luz diez ta-za ca-be-za', 'Pago la luz el diez.'),
  lesson('le-che', 'leche', 'ch', '', 'cha che chi cho chu', 'no-che fe-cha o-cho de-re-cho', 'Hay ocho chiles en la mesa.'),
  lesson('ca-rro', 'carro', 'rr', '', 'rra rre rri rro rru', 'tie-rra pe-rro ba-rrio ce-rra-do', 'El correo está cerrado.'),
  lesson('ja-bón', 'jabon', 'j ge', 'j J', 'ja je ji jo ju', 'hi-jo ca-ja gen-te tar-je-ta', 'Mi hijo lee la hoja.'),
  lesson('que-so', 'queso', 'que', 'q Q', 'que qui', 'quin-ce a-quí che-que es-qui-na', 'Quiero queso y tortilla.'),
  lesson('pi-ña', 'pina', 'ñ', 'ñ Ñ', 'ña ñe ñi ño ñu', 'ba-ño ni-ña ma-ña-na se-ñor', 'La señora llega mañana.'),
  lesson('ta-xi', 'taxi', 'x', 'x X', 'xa xe xi xo xu', 'e-xa-men tex-to é-xi-to au-xi-lio', 'El taxi me lleva al examen.'),
  lesson('ki-lo', 'kilo', 'k w', 'k K w W', 'ka ke ki ko ku', 'ki-lo wi-fi Ka-ri-na Wal-ter', 'Walter vende por kilo.'),
  lesson('tra-ba-jo', 'trabajo', 'r+', '', 'tra pre bri cro gru', 'pre-cio li-bro cua-tro pe-li-gro', 'Tengo trabajo, gracias.'),
  lesson('pla-to', 'plato', 'l+', '', 'pla ble cli flo glu', 'cla-ro ha-blo in-glés em-ple-o', 'Hablo claro. Ya sé leer y escribir.'),
];
export const ALL_IDS: readonly string[] = [VOWELS_ID, ...LESSONS.map(({ id }) => id)];
export const lessonOf = (id: string): Lesson | null => LESSONS.find((one) => one.id === id) ?? null;
export const pictureOf = (word: string): PictureName | null => LESSONS.find((one) => one.word === word)?.picture ?? null;

/** ---- What a word needs ---- */
const PLAIN: Record<string, string> = { á: 'a', é: 'e', í: 'i', ó: 'o', ú: 'u', ü: 'u' };
/** The ends of a word's signs. Matches "ch", "que" (as "qu"), "gu" before e; rejects "u" alone in "qu". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=rr%7Cll%7Cch%7Cqu%7Cgu%28%3F%3D%5Bei%5D%29%7Cc%28%3F%3D%5Bei%5D%29%7Cg%28%3F%3D%5Bei%5D%29%7C%5Ba-z%C3%B1%5D */
const SIGNS = /rr|ll|ch|qu|gu(?=[ei])|c(?=[ei])|g(?=[ei])|[a-zñ]/g;
/** Two consonants said in one go. Matches "tr" in "trabajo" and "pl" in "plato"; rejects "lr". Tester: https://regex101.com/?flavor=javascript&regex=%5Bbcdfgpt%5D%28%5Brl%5D%29 */
const TOGETHER = /[bcdfgpt]([rl])/g;
/** How our lists name them. */
const NAMES: Record<string, string> = { qu: 'que', gu: 'gue' };
const SOFT: Record<string, string> = { c: 'ce', g: 'ge' };
/** Matches "e" and "i"; rejects "a". Tester: https://regex101.com/?flavor=javascript&regex=%5Bei%5D */
const BEFORE = /[ei]/;

const plainOf = (text: string): string => [...text.toLowerCase()].map((letter) => PLAIN[letter] ?? letter).filter((letter) => letter !== DROP).join('');
/** A word's signs, in order: "queso" is que, e, s, o. */
export function signsIn(text: string): string[] {
  const plain = plainOf(text);
  return [...plain.matchAll(SIGNS)].map((match) => {
    const sign = match[0];
    const next = plain[match.index + sign.length] ?? '';
    return SOFT[sign] && BEFORE.test(next) ? SOFT[sign]! : NAMES[sign] ?? sign;
  });
}
/** Every sign somebody has to know to read this. */
export const signsOf = (text: string): Set<string> => new Set([...signsIn(text), ...[...plainOf(text).matchAll(TOGETHER)].map(([, second]) => `${second}+`)]);
/** What is known when a lesson ends. */
export function knownAfter(id: string): Set<string> {
  const last = LESSONS.findIndex((one) => one.id === id);
  return new Set([...VOWELS.map(({ letter }) => letter), ...LESSONS.slice(0, last + 1).flatMap(({ signs }) => signs)]);
}

/** ---- What is asked ---- */
export type Step =
  | { kind: 'vowel'; vowel: Vowel }
  | { kind: 'meet'; word: string; picture: PictureName; sign: string }
  | { kind: 'trace'; letter: string }
  | { kind: 'family'; parts: readonly string[] }
  /** One of three is said: where does it say so? */
  | { kind: 'which'; ask: string; of: readonly string[] }
  /** It is said, and put together from its syllables. */
  | { kind: 'build'; word: string; tiles: readonly string[] }
  | { kind: 'read'; word: string }
  /** Which of three is drawn. */
  | { kind: 'mean'; word: string; of: readonly PictureName[] }
  | { kind: 'line'; line: string };

/** Always the same for the same number, so that going back shows what was there. */
function mixer(seed: number): () => number {
  const state = { now: seed };
  return () => { state.now = (state.now * 1103515245 + 12345) % 2147483648; return state.now / 2147483648; };
}
export function shuffled<T>(items: readonly T[], seed: number): T[] {
  const chance = mixer(seed + 1);
  return items.map((item) => ({ item, at: chance() })).sort((a, b) => a.at - b.at).map(({ item }) => item);
}
const seedOf = (text: string, time: number): number => [...text].reduce((sum, letter) => (sum * 31 + letter.codePointAt(0)!) % 1000003, time * 97 + 7);

const CHOICES = 3;
/** Three to choose from, the right one among them. */
export const among = <T>(right: T, others: readonly T[], seed: number): T[] => shuffled([right, ...shuffled(others.filter((other) => other !== right), seed).slice(0, CHOICES - 1)], seed + 3);

const ASKED = 3;
const BUILT = 2;

export const REVIEW_ID = 'recordar';
const RECALLED = 4;
/** What was learned a while ago is asked again: that is what makes it stay. Words are read, not only heard. */
export function reviewOf(done: readonly string[], time: number): Step[] {
  const known = LESSONS.filter(({ id }) => done.includes(id));
  if (known.length < CHOICES) return [];
  const all = known.flatMap(({ word, words }) => [word, ...words]);
  const asked = shuffled(all, seedOf('ask', time)).slice(0, RECALLED);
  const drawn = shuffled(known, seedOf('draw', time)).slice(0, RECALLED);
  const said = shuffled(all.filter((word) => !asked.includes(word)), seedOf('say', time)).slice(0, RECALLED);
  return asked.flatMap((ask, i): Step[] => {
    const [drawing, word] = [drawn[i], said[i]];
    return [
      { kind: 'which', ask, of: among(ask, all, seedOf(ask, time)) },
      ...(drawing ? [{ kind: 'mean', word: drawing.word, of: among(drawing.picture, known.map(({ picture }) => picture), seedOf(drawing.word, time)) } as const] : []),
      ...(word ? [{ kind: 'read', word } as const] : []),
    ];
  });
}

/** Everything a lesson asks, in order. `time` is how often it was done: another time, other questions. */
export function stepsOf(id: string, time = 0): Step[] {
  if (id === VOWELS_ID) {
    const small = VOWELS.map(({ letter }) => letter);
    const asked = shuffled(small, seedOf('small', time));
    return [
      ...VOWELS.flatMap((vowel): Step[] => [{ kind: 'vowel', vowel }, { kind: 'trace', letter: vowel.letter }]),
      ...asked.map((ask, i): Step => ({ kind: 'which', ask, of: among(ask, small, seedOf(ask, time + i)) })),
      ...VOWELS.map(({ big }): Step => ({ kind: 'trace', letter: big })),
    ];
  }
  const now = lessonOf(id);
  if (!now) return [];
  const at = LESSONS.indexOf(now);
  const before = LESSONS.slice(Math.max(0, at - 4), at);
  // Asked against what looks or sounds like it: the same family, and the one before.
  const near = [...now.family, ...(before.at(-1)?.family ?? [])];
  const asked = shuffled(now.family, seedOf(id, time)).slice(0, ASKED);
  const long = now.words.filter((word) => partsOf(word).length > 1);
  const built = shuffled(long, seedOf(`${id}+`, time)).slice(0, BUILT);
  const seen = [now, ...before];
  return [
    { kind: 'meet', word: now.word, picture: now.picture, sign: now.signs[0]! },
    ...now.letters.map((letter): Step => ({ kind: 'trace', letter })),
    { kind: 'family', parts: now.family },
    ...asked.map((ask, i): Step => ({ kind: 'which', ask, of: among(ask, near, seedOf(ask, time + i)) })),
    ...built.map((word): Step => ({ kind: 'build', word, tiles: shuffled([...partsOf(word), ...near.filter((part) => !partsOf(word).includes(part)).slice(0, 1)], seedOf(word, time)) })),
    ...now.words.map((word): Step => ({ kind: 'read', word })),
    ...(before.length >= CHOICES - 1 ? shuffled(seen, seedOf(`${id}?`, time)).slice(0, 1).map(({ word, picture }): Step => ({ kind: 'mean', word, of: among(picture, seen.map((one) => one.picture), seedOf(word, time)) })) : []),
    { kind: 'line', line: now.line },
  ];
}
