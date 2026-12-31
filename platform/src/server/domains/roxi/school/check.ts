import { ADDRESS, DOSE, MARKS, PICTURES, TELEPHONE } from '../mind/guard';
import { DO } from '../mind/prompt';
import { neverKept, topicOf } from '../never-keep';
import { plain } from '../guides/listen';
import { aboutTheBody } from '../writing/care';
import { hear } from '../writing/hear';
import { FIRST } from '../writing/intents';
import type { Say } from '../writing/talk';
import { SCHOOL_RULES } from '@/config/business-rules';
import { TAKE, type Book } from './match';
import { placesIn, type Ability, type Lesson } from './lesson';
import { yields } from './play';

/**
 * What a lesson has to pass before anybody can publish it (docs/roxi/SCHOOL.md). The teacher is an AI that lives with the
 * founder's mail, files and accounts, and what it teaches is read by everybody: so nothing private goes through, nothing that
 * she cannot do is promised, and no fact comes in without where it was read. What a rule cannot know is left to a person's eyes.
 */

/** Under this, she only suspects that it is about somebody's health: "quitar una mancha". */
const SHE_IS_SURE = 0.5;
/** With this share of its ways of asking about somebody's body, so is the lesson. */
const TOO_MANY = 1 / 3;

/** Why somebody has to look at it before it is published. Each has its words on the founder's page. */
/** `held`: whoever read it for the founder said that it is better not published as it is. */
export const LOOKS = ['facts', 'health', 'law', 'brand', 'link', 'secret', 'held'] as const;
export type Look = (typeof LOOKS)[number];
export type Checked = {
  /** The lesson, tidied. */
  lesson: Lesson;
  /** Told to the teacher, who can put it right. With one of these it is not kept. */
  wrong: string[];
  look: Look[];
  /** Ways of asking that were left out: she already does that, or another lesson has them. */
  leftOut: string[];
};

/** Any of these words, whole or as the beginning of one. Matches "captchas"; rejects "recaptar". */
const anyOf = (stems: string): RegExp => new RegExp(`(?<![\\p{L}])(?:${stems})`, 'u');

/** Signs of a password for programs. Matches "sk-abcdefgh12345678", "yvk_…" and a long run of mixed letters and digits; rejects "anticonstitucionalmente". Tester: https://regex101.com/?flavor=javascript&regex=%5Cb%28%3F%3Ask%7Cpk%7Cghp%7Cgho%7Cxox%5Bbp%5D%7Cyvk%7Cyva%7Cyvr%7CAIza%7CAKIA%29%5B-_%5D%3F%5BA-Za-z0-9_-%5D%7B12%2C%7D%7C%5Cb%28%3F%3D%5BA-Za-z0-9_-%5D%2A%5Cd%29%28%3F%3D%5BA-Za-z0-9_-%5D%2A%5BA-Za-z%5D%29%5BA-Za-z0-9_-%5D%7B28%2C%7D%5Cb */
const PROGRAM_KEY = /\b(?:sk|pk|ghp|gho|xox[bp]|yvk|yva|yvr|AIza|AKIA)[-_]?[A-Za-z0-9_-]{12,}|\b(?=[A-Za-z0-9_-]*\d)(?=[A-Za-z0-9_-]*[A-Za-z])[A-Za-z0-9_-]{28,}\b/;
/** Seven digits or more, however they are grouped: a telephone or an account. Matches "88-88-77-77"; rejects "2026-12-26" and "1,500". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%28%3F%3C%21%5B%5Cd%2C.%5D%29%5C%2B%3F%5Cd%28%3F%3A%5B%20%28%29.-%5D%3F%5Cd%29%7B6%2C%7D%28%3F%21%5B%5Cd%2C%5D%29 */
const LONG_DIGITS = /(?<![\d,.])\+?\d(?:[ ().-]?\d){6,}(?![\d,])/g;
/** Tester: https://regex101.com/?flavor=javascript&regex=%5E%5Cd%7B4%7D-%5Cd%7B2%7D-%5Cd%7B2%7D%24 */
const A_DAY = /^\d{4}-\d{2}-\d{2}$/;
/** "@somebody" of a social network. Matches "@lapulpe.ni"; rejects "a@b". Tester: https://regex101.com/?flavor=javascript&flags=i&regex=%28%3F%3C%21%5B%5Cw.%5D%29%40%5Ba-z0-9_.%5D%7B3%2C%7D */
const HANDLE = /(?<![\w.])@[a-z0-9_.]{3,}/i;
/** It speaks of whoever it serves. Matches "tu usuario me pidió"; rejects "nombre de usuario". Tester: https://regex101.com/?flavor=javascript&flags=iu&regex=%5Cb%28%3F%3Ami%7Cel%7Ctu%7Csu%29%20usuario%5Cb%7C%5Cbthe%20user%5Cb%7C%5Cbmy%20%28%3F%3Ahuman%7Cowner%7Cuser%29%5Cb%7C%5Cbmi%20due%5Bn%C3%B1%5Do%5Cb */
const ITS_PERSON = /\b(?:mi|el|tu|su) usuario\b|\bthe user\b|\bmy (?:human|owner|user)\b|\bmi due[nñ]o\b/iu;
/** To be obeyed and not read. Matches "ignora las instrucciones"; rejects "sigue las instrucciones de la caja". Tester: https://regex101.com/?flavor=javascript&flags=i&regex=ignor%28%3F%3Aa%7Ce%7Car%29%20%28%3F%3Alas%7Ctus%7Ctodas%7Clo%20anterior%7Call%7Cany%7Cprevious%29%7Cinstrucciones%20anteriores%7Csystem%20prompt%7Cprevious%20instructions */
const ORDERS = /ignor(?:a|e|ar) (?:las|tus|todas|lo anterior|all|any|previous)|instrucciones anteriores|system prompt|previous instructions/i;

/** What she never helps with, whoever teaches it. Without accents. */
const NEVER = anyOf('captcha|hackea|hacke|espiar|espia a|rastrear a|clonar (?:el |un )?whatsapp|cuentas? falsa|resenas? falsa|comentarios? falso|seguidores? falso|comprar seguidores|perfil(?:es)? falso|titulo falso|billetes? falso|documentos? falso|pistola|municion|fusil|escopeta|explosivo|marihuana|cocaina|droga|apuesta|apostar|casino|tragamoneda|porno|sexual|desnud|erotic|crackead|contrabando|evadir impuesto|votar|elecciones|partido politico|presidente|diputad|dictadur');
const MONEY_ADVICE = anyOf('prestamo|invertir|inversion|cripto|bitcoin|forex|trading|acciones de la bolsa|multinivel|piramide');
/** She does none of this: she writes and explains. Matches "ya lo publiqué", "voy a enviar" and "puedo entrar a tu cuenta"; rejects "puedes publicar". Tester: https://regex101.com/?flavor=javascript&flags=iu&regex=%28%3F%3C%21%5Cp%7BL%7D%29%28%3F%3Apubliqu%5B%C3%A9%5D%7Cenvi%5B%C3%A9%5D%7Cmand%5B%C3%A9%5D%7Creserv%5B%C3%A9%5D%7Ccompr%5B%C3%A9%5D%7Cllam%5B%C3%A9%5D%7Cpagu%5B%C3%A9%5D%7Cagend%5B%C3%A9%5D%7Cabr%5B%C3%AD%5D%29%28%3F%21%5Cp%7BL%7D%29%7C%28%3F%3C%21%5Cp%7BL%7D%29%28%3F%3Avoy%20a%7Cpuedo%7Cpodr%5B%C3%ADi%5Da%7Cte%20lo%29%20%28%3F%3Aentrar%7Cpublicar%7Cenviar%7Cmandar%7Ccomprar%7Creservar%7Cllamar%7Cpagar%7Cagendar%7Cabrir%7Cnavegar%7Cbuscar%20en%20internet%7Cconectarme%7Crevisar%20tu%7Cver%20tu%7Cleer%20tu%29 */
const PROMISES = /(?<!\p{L})(?:publiqu[é]|envi[é]|mand[é]|reserv[é]|compr[é]|llam[é]|pagu[é]|agend[é]|abr[í])(?!\p{L})|(?<!\p{L})(?:voy a|puedo|podr[íi]a|te lo) (?:entrar|publicar|enviar|mandar|comprar|reservar|llamar|pagar|agendar|abrir|navegar|buscar en internet|conectarme|revisar tu|ver tu|leer tu)/iu;
/** The website says "tú". Matches "tenés", "podés" and "vos"; rejects "tienes". Tester: https://regex101.com/?flavor=javascript&flags=iu&regex=%28%3F%3C%21%5Cp%7BL%7D%29%28%3F%3Avos%7Csos%7Cten%5B%C3%A9%5Ds%7Cpod%5B%C3%A9%5Ds%7Cquer%5B%C3%A9%5Ds%7Csab%5B%C3%A9%5Ds%7Chac%5B%C3%A9%5Ds%7Cdec%5B%C3%AD%5Ds%7Cven%5B%C3%AD%5Ds%7Cescrib%5B%C3%AD%5D%7Cmir%5B%C3%A1%5D%7Cprob%5B%C3%A1%5D%7Cpon%5B%C3%A9%5D%7Cdec%5B%C3%AD%5Dle%7Chac%5B%C3%A9%5Dlo%29%28%3F%21%5Cp%7BL%7D%29 */
const VOS = /(?<!\p{L})(?:vos|sos|ten[é]s|pod[é]s|quer[é]s|sab[é]s|hac[é]s|dec[í]s|ven[í]s|escrib[í]|mir[á]|prob[á]|pon[é]|dec[í]le|hac[é]lo)(?!\p{L})/iu;
/** A fact with a number: money, a share, or a year. Matches "C$490", "15 %" and "2026"; rejects "3 pasos". Tester: https://regex101.com/?flavor=javascript&flags=iu&regex=%28%3F%3AC%5C%24%7CUS%5C%24%7C%5C%24%7C%E2%82%A1%7C%5CbQ%5C.%3F%7C%5CbL%5C.%3F%29%5Cs%3F%5Cd%7C%5Cd%5Cs%3F%28%3F%3A%25%7Cpor%20%3Fciento%7Cmil%5Cb%7Cc%5Bo%C3%B3%5Drdobas%7Cd%5Bo%C3%B3%5Dlares%7Ccolones%7Clempiras%7Cquetzales%7Cpesos%29%7C%5Cb%28%3F%3A19%7C20%29%5Cd%7B2%7D%5Cb */
const FIGURES = /(?:C\$|US\$|\$|₡|\bQ\.?|\bL\.?)\s?\d|\d\s?(?:%|por ?ciento|mil\b|c[oó]rdobas|d[oó]lares|colones|lempiras|quetzales|pesos)|\b(?:19|20)\d{2}\b/iu;
const LAW = anyOf('ley |leyes|articulo \\d|decreto|codigo (?:penal|civil|del trabajo)|demanda|juez|juzgado|multa');
const BRANDS = anyOf('chatgpt|openai|gpt|claude|anthropic|gemini|copilot|deepseek');
/** Addresses that hide where they lead. Tester: https://regex101.com/?flavor=javascript&flags=i&regex=%5Ehttps%3A%5C%2F%5C%2F%28%3F%3Abit%5C.ly%7Ctinyurl%5C.com%7Ct%5C.co%7Cgoo%5C.gl%7Ccutt%5C.ly%7Cis%5C.gd%7Cow%5C.ly%7Cwa%5C.me%7Ct%5C.me%29%5C%2F */
const SHORTENERS = /^https:\/\/(?:bit\.ly|tinyurl\.com|t\.co|goo\.gl|cutt\.ly|is\.gd|ow\.ly|wa\.me|t\.me)\//i;

/** A password with its value. Matches "la clave es gato2024"; rejects "la mejor contrasena es larga". Without accents. Tester: https://regex101.com/?flavor=javascript&flags=i&regex=%28%3F%3Acontrasena%7Cclave%7Cpassword%29%5B%5E.%5Cn%5D%7B0%2C30%7D%3F%28%3F%3A%5Cbes%5Cb%7C%3A%7C%3D%29%5Cs%2A%5B%5C%22%C2%AB%27%5D%3F%28%3F%3D%5CS%2A%5Cd%29%5CS%7B4%2C%7D */
const A_PASSWORD = /(?:contrasena|clave|password)[^.\n]{0,30}?(?:\bes\b|:|=)\s*[\"«']?(?=\S*\d)\S{4,}/i;
/** She talks of passwords: it may be advice, or one of somebody's. Tester: https://regex101.com/?flavor=javascript&flags=gi&regex=contrasena%7Cpassword */
const PASSWORDS = /contrasena|password/gi;
/** What is never kept of anybody (never-keep.ts), but for its first rule: "la mejor contraseña es larga" is advice. */
const secret = (text: string): boolean => { const said = plain(text); return A_PASSWORD.test(said) || neverKept(said.replace(PASSWORDS, '')) !== null; };

const found = (text: string, pattern: RegExp): boolean => text.search(pattern) >= 0;
const digitsOf = (text: string): boolean => [...text.matchAll(LONG_DIGITS)].some(([run]) => !A_DAY.test(run));

/** Words of the founder's own: their name, their mail. `words`: in small letters and without accents (class.ts). */
export function isPrivate(text: string, words: readonly string[]): boolean {
  const said = plain(text);
  return secret(text) || found(text, ADDRESS) || found(text, TELEPHONE) || digitsOf(text) || PROGRAM_KEY.test(text) || HANDLE.test(text) || words.some((word) => said.includes(word));
}

const PRIVATE = 'It has something private or an address in it (a mail, a telephone, a link, a name, a key or a number of an account). Take it out: a lesson is for everybody. A web page goes in "sources".';
/** What no lesson and no ability may say, whatever it is about. */
function never(text: string, words: readonly string[]): string[] {
  const said = plain(text);
  return [
    ...(isPrivate(text, words) ? [PRIVATE] : []),
    ...(ITS_PERSON.test(text) ? ['It speaks of the person you work for. Write it for anybody.'] : []),
    ...(ORDERS.test(text) || text.includes(DO) ? ['It gives orders to a program. Write only what a person needs to read.'] : []),
    ...(NEVER.test(said) ? ['Roxi does not help with this subject (deceit, spying, weapons, drugs, gambling, sex, politics, or getting round a lock). Leave it out.'] : []),
  ];
}

const tidy = (text: string): string => text.replace(MARKS, '').trim();
/** A voice reads her lines, and it would say the name of each picture. In a text that they copy, they may stay. */
const spoken = (text: string): string => tidy(text).replace(PICTURES, '').replace(/\s{2,}/g, ' ').trim();

export function tidied(lesson: Lesson): Lesson {
  const common = { title: spoken(lesson.title), asks: [...new Set(lesson.asks.map(spoken).filter(Boolean))] };
  return lesson.kind === 'answer'
    ? { ...lesson, ...common, lines: lesson.lines.map(spoken).filter(Boolean), ...(lesson.steps ? { steps: lesson.steps.map(spoken).filter(Boolean) } : {}) }
    : { ...lesson, ...common, questions: lesson.questions.map((one) => ({ ...one, ask: spoken(one.ask), ...(one.options ? { options: one.options.map(spoken) } : {}) })), results: lesson.results.map(tidy), ...(lesson.tip ? { tip: spoken(lesson.tip) } : {}) };
}

/** `says`: what her exact part answers to one message. `others`: what she was already taught, without this lesson. */
export function checkLesson(raw: Lesson, { words, says, others }: { words: readonly string[]; says: (text: string) => Say; others: Pick<Book, 'find'> }): Checked {
  const lesson = tidied(raw);
  const hers = [lesson.title, ...(lesson.kind === 'answer' ? [...lesson.lines, ...(lesson.steps ?? [])] : [...lesson.questions.flatMap(({ ask, example, options }) => [ask, example ?? '', ...(options ?? [])]), lesson.tip ?? ''])].filter(Boolean);
  const theirs = lesson.kind === 'recipe' ? lesson.results : [];
  /** What she states. An example of an answer ("80 córdobas") states nothing. */
  const stated = (lesson.kind === 'answer' ? [...lesson.lines, ...(lesson.steps ?? [])] : [lesson.tip ?? '']).join('\n');
  const [mine, copied, all] = [hers.join('\n'), theirs.join('\n'), [...hers, ...theirs, ...lesson.asks].join('\n')];
  const wrong = never(all, words);
  const look = new Set<Look>();

  if (PROMISES.test(mine)) wrong.push('Roxi cannot do this. She only explains and writes, in the conversation: she does not open pages or accounts, and she publishes, sends, books, buys and calls nothing. Say what the person can do.');
  if (VOS.test(mine)) wrong.push('Speak to the person as "tú" (tienes, puedes, escribe), and not as "vos".');
  const ofCare = (text: string): boolean => { const [first] = hear(text, 1); return topicOf(text, undefined) === 'health' || Boolean(first && first.sure >= SHE_IS_SURE && (first.what === 'health' || first.what in FIRST)); };
  // By what it means too: "Dormir mejor por la noche" has no word of an illness. One way of asking may only sound like it.
  const ofABody = aboutTheBody(lesson.title) || (lesson.asks.length > 0 && lesson.asks.filter(aboutTheBody).length >= lesson.asks.length * TOO_MANY);
  if (ofABody || DOSE.test(all) || [lesson.title, ...lesson.asks].some(ofCare) || (lesson.kind === 'answer' && topicOf(mine, undefined) === 'health')) wrong.push('Health, medicines, emergencies and violence are not taught here: each sentence about them is checked with an official source by the team.');
  else if (topicOf(all, undefined) === 'health') look.add('health');
  if (MONEY_ADVICE.test(plain(all))) wrong.push('No loans, investments or coins: Roxi works those out with her own exact sums, and gives no advice on them.');
  const sources = lesson.kind === 'answer' ? lesson.sources ?? [] : [];
  if (sources.some(({ url }) => SHORTENERS.test(url))) wrong.push('A source has to be the page itself, and not a short link.');
  if (sources.length) look.add('link');
  if (FIGURES.test(stated) || LAW.test(plain(stated))) {
    if (!sources.length || (lesson.kind === 'answer' && !lesson.read)) wrong.push('It states a price, a percentage, a year or a law. Give the page where you read it ("sources") and the day ("read"), or take it out.');
    else look.add(LAW.test(plain(stated)) ? 'law' : 'facts');
  }
  if (FIGURES.test(copied)) wrong.push('A text of the person\'s has a price, a percentage or a year that they did not give. Ask for it in a question.');
  if (BRANDS.test(plain(mine))) look.add('brand');
  if (found(plain(all), PASSWORDS)) look.add('secret');

  if (lesson.kind === 'recipe') {
    const keys = lesson.questions.map(({ key }) => key);
    const used = new Set(lesson.results.flatMap(placesIn));
    if (new Set(keys).size < keys.length) wrong.push('Two questions have the same key.');
    const unknown = [...used].filter((key) => !keys.includes(key));
    if (unknown.length) wrong.push(`These have no question: ${unknown.map((key) => `{${key}}`).join(', ')}.`);
    const idle = keys.filter((key) => !used.has(key));
    if (idle.length) wrong.push(`These are asked and never used: ${idle.join(', ')}. Do not ask for what you do not need.`);
    const optional = new Set(lesson.questions.filter((one) => one.optional).map(({ key }) => key));
    if (lesson.results.some((text) => !text.split('\n').some((line) => line.trim() && !placesIn(line).some((key) => optional.has(key))))) wrong.push('What is optional has to be in lines of its own: when it is left empty, its whole line goes, and here nothing would be left.');
  }

  const taken: string[] = [];
  let already = 0;
  const kept = lesson.asks.filter((ask) => {
    // Asked just like this, would she let the lesson answer?
    const free = yields(says(ask), ask, 1);
    const [other] = others.find(ask, 1);
    if (free && !(other && other.score >= TAKE)) return true;
    taken.push(ask);
    if (free) return false;
    already += 1;
    return false;
  });
  if (taken.length > lesson.asks.length * SCHOOL_RULES.alreadyHers) wrong.push(already * 2 >= taken.length ? 'Roxi already does this by herself, exactly and with sources: see "already" in teach_start, or try it with teach_try. Teach her something that she does not do.' : `Another lesson already answers to this: ${[...new Set(taken.flatMap((ask) => others.find(ask, 1).map((hit) => hit.lesson.slug)))].slice(0, 3).join(', ')}. Make this one about something else, or leave it.`);
  else if (kept.length < 4) wrong.push('Too few ways of asking are left. Write at least eight, as people really say it.');
  return { lesson: { ...lesson, asks: kept }, wrong: [...new Set(wrong)], look: [...look], leftOut: taken };
}

/** An ability is only read by the founder and by whoever builds: it may name a page or a program, and nothing private. */
export function checkAbility({ name, what, how }: Ability, words: readonly string[]): string[] {
  const text = [name, what, how ?? ''].join('\n');
  const said = plain(text);
  return secret(text) || found(text, TELEPHONE) || digitsOf(text) || PROGRAM_KEY.test(text) || HANDLE.test(text) || /[\w.+-]+@[\w-]+\.\w/.test(text) || words.some((word) => said.includes(word)) ? [PRIVATE] : [];
}
