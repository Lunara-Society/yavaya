import { listen, plain } from '../guides/listen';
import { HEARD } from '../writing/care';
import { everHeard, hear } from '../writing/hear';
import { FIRST } from '../writing/intents';
import { NO, only, UNSURE, type Say } from '../writing/talk';
import { thinksAbout } from '../mind/prompt';
import { fill, type AnswerLesson, type Lesson, type Question, type RecipeLesson } from './lesson';
import { ALMOST_SAME, TAKE, type Book } from './match';
import { agrees, meant } from './nearest';

/**
 * A conversation gone over with what a teacher taught her (docs/roxi/SCHOOL.md). Like talk.ts, it decides and does nothing, and
 * remembers nothing between two calls: the same messages always end in the same place, and what somebody answers to a recipe is
 * on no server. Her exact part goes first in everything that it does; a lesson is for what it does not.
 */
export type Now =
  | { is: 'answer'; lesson: AnswerLesson }
  /** `at`: which question. `again`: they left empty one that is needed. */
  | { is: 'question'; lesson: RecipeLesson; at: number; again: boolean }
  | { is: 'made'; lesson: RecipeLesson; text: string; more: boolean }
  /** They stopped it. */
  | { is: 'left' };
export type Played = {
  now: Now | null;
  /** Which of the messages were for a lesson. The exact part does not go over them: "vendo tortillas" was an answer, and not an ad. */
  mine: ReadonlySet<number>;
  /** What they just wrote began it, and it was not the answer to anything. */
  begins: boolean;
};

const STOP = [...NO, 'ya no', 'ya no quiero', 'para', 'parar', 'salir', 'stop', 'cancel'];
const SKIP = [...UNSURE, 'no', 'nop', 'nel', 'no hay', 'saltar', 'saltar esta', 'paso', 'siguiente', 'ninguno', 'ninguna', 'nada', 'no tengo', 'no tiene', 'skip', 'skip this one'];
const ANOTHER = ['otra version', 'otra', 'otro', 'dame otra', 'dame otro', 'hazme otra', 'haceme otra', 'otra opcion', 'otra forma', 'no me gusta', 'no me gusto', 'cambialo', 'cambiala', 'otra vez', 'another version', 'another', 'another one'];
const AGAIN = ['empezar de nuevo', 'de nuevo', 'desde el principio', 'start again', 'start over'];

/** As much as an answer says. */
const LONGEST = 500;
/** What a telephone adds, or a hurry. Matches the end of "nacatamales. "; rejects "¿sí?". Tester: https://regex101.com/?flavor=javascript&regex=%5B%5Cs.%2C%3B%5D%2B%24 */
const END = /[\s.,;]+$/;
/** Lines and spaces one after another. Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%5Cs%2B */
const SPACES = /\s+/g;
/** Only a number: the button that they press on WhatsApp. Matches "2"; rejects "2 libras". Tester: https://regex101.com/?flavor=javascript&regex=%5E%5Cs%2A%28%5B1-9%5D%29%5Cs%2A%24 */
const PRESSED = /^\s*([1-9])\s*$/;
/** They ask, and do not answer. Matches "¿cuánto cuesta?"; rejects "no sé". Tester: https://regex101.com/?flavor=javascript&regex=%5B%C2%BF%3F%5D */
const ASKS = /[¿?]/;
/** From here on, what they ask in the middle of a recipe is another thing. */
const ANOTHER_THING = 0.5;

const isAlarm = (text: string): boolean => { const [first] = hear(text, 1); return first?.sure === 1 && first.what in FIRST; };

/** What she guessed with her general ear, and may have guessed wrong. The rest she reads by exact words: a sum, a note, a danger. */
const GUESSED: ReadonlySet<Say['do']> = new Set<Say['do']>(['guide', 'ask_country', 'search', 'paper', 'ask_ad', 'no_ad']);
/** She is this sure of it. It counts for nothing when a word of it is new to her ("tiktok"): it is what it is about. */
const NO_DOUBT = 0.9;

/**
 * May a lesson answer this, when it fits with this `score`? Always where she had nothing of her own; and where she only
 * guessed, when they asked almost word by word for the lesson ("comunicado para la colonia" sounded to her like health).
 */
export function yields(say: Say, text: string, score: number): boolean {
  // The guide of letters says how one is written. A recipe writes it.
  if (say.do === 'lost' || say.do === 'choose' || (say.do === 'guide' && (thinksAbout(say.id) || say.id === 'write_letter'))) return true;
  if (score < ALMOST_SAME) return false;
  const sure = hear(text, 1)[0]?.sure ?? 0;
  return (GUESSED.has(say.do) && (sure < NO_DOUBT || listen(text).some((word) => !everHeard(word)))) || (say.do === 'words' && say.key === 'health' && sure < HEARD);
}

/** What she says when a single word sounded like it ("cómo sé si lo que dice una inteligencia artificial es verdad" is not "who are you?"). */
const OF_A_WORD: ReadonlySet<string> = new Set(['who', 'can_do', 'human', 'news', 'weather', 'my_account', 'asks_seller', 'no_shop', 'other']);
/** How much nearer a lesson has to be than what she does by herself, and more the surer she was. */
const [OVER_NOTHING, OVER_A_GUESS, OVER_A_SURE_ONE] = [0.1, 0.15, 0.25];
export const ofAWord = (say: Say & { do: 'words' }, text: string): boolean => OF_A_WORD.has(say.key) || (say.key === 'health' && (hear(text, 1)[0]?.sure ?? 0) < HEARD);
/** The lesson that they mean, although they said it in other words. */
function byMeaning(book: Book, say: Say, text: string): Lesson | null {
  const sure = hear(text, 1)[0]?.sure ?? 0;
  const nothing = say.do === 'lost' || say.do === 'choose' || (say.do === 'guide' && thinksAbout(say.id));
  if (!nothing && !GUESSED.has(say.do) && !(say.do === 'words' && ofAWord(say, text))) return null;
  const { lesson, over } = meant(book, text);
  return lesson && over >= (nothing ? OVER_NOTHING : sure < NO_DOUBT ? OVER_A_GUESS : OVER_A_SURE_ONE) ? lesson : null;
}

/** What they answered, ready to go in the middle of a sentence. */
function given(text: string, { options }: Question): string {
  const pressed = PRESSED.exec(text)?.[1];
  const said = (pressed && options?.[Number(pressed) - 1]) || text;
  const same = options?.find((option) => plain(option) === plain(said.trim()));
  return (same ?? said).slice(0, LONGEST).replace(SPACES, ' ').replace(END, '').trim();
}

/** `opens`: what her exact part would say to the last of these. */
export function play(book: Book, said: readonly string[], opens: (upTo: readonly string[]) => Say): Played {
  const mine = new Set<number>();
  let [now, begins]: [Now | null, boolean] = [null, false];
  let going: { lesson: RecipeLesson; answers: Array<string | null>; version: number; over: boolean } | null = null;

  const show = (again = false): Now => {
    const { lesson, answers, version } = going!;
    if (answers.length < lesson.questions.length) return { is: 'question', lesson, at: answers.length, again };
    going!.over = true;
    const known = Object.fromEntries(lesson.questions.flatMap(({ key }, i) => (answers[i] ? [[key, answers[i]]] : [])));
    return { is: 'made', lesson, text: fill(lesson.results[version % lesson.results.length]!, lesson.questions, known), more: lesson.results.length > 1 };
  };

  said.forEach((text, i) => {
    begins = false;
    if (going) {
      const { lesson, answers, over } = going;
      if (over) {
        const another = only(text, ANOTHER);
        if (another || only(text, AGAIN)) {
          if (another) going.version += 1; else going = { ...going, answers: [], over: false };
          mine.add(i);
          now = show();
          return;
        }
      } else if (!isAlarm(text) && !(ASKS.test(text) && (hear(text, 1)[0]?.sure ?? 0) >= ANOTHER_THING)) {
        mine.add(i);
        const question = lesson.questions[answers.length]!;
        const skips = only(text, SKIP) || !given(text, question);
        // "¿Hay algo nuevo que decirle?" "No": it answers what may be left empty. To the rest, a no is a no.
        if (only(text, STOP) && !(question.optional && skips)) { going = null; now = { is: 'left' }; return; }
        if (skips && !question.optional) { now = show(true); return; }
        answers.push(skips ? null : given(text, question));
        now = show();
        return;
      }
      going = null;
    }
    now = null;
    // The name of a lesson is what its button sends: it is that one, whatever it sounds like ("Guardar versiones de un archivo" is no saving).
    const named = isAlarm(text) ? undefined : book.named(text);
    let lesson: Lesson | null = named ?? null;
    if (!lesson) {
      const say = opens(said.slice(0, i + 1).filter((_, at) => !mine.has(at)));
      const [hit] = book.find(text, 1);
      lesson = hit && hit.score >= TAKE && yields(say, text, hit.score) && (hit.score >= ALMOST_SAME || agrees(book, text, hit.lesson)) ? hit.lesson : byMeaning(book, say, text);
    }
    if (!lesson) return;
    mine.add(i);
    begins = true;
    if (lesson.kind === 'answer') { now = { is: 'answer', lesson }; return; }
    going = { lesson, answers: [], version: 0, over: false };
    now = show();
  });
  return { now, mine, begins };
}
