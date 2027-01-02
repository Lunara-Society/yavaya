import type { Locale } from '@/i18n/config';
import { aidWords } from '@/i18n/aid';
import { guidesContent } from '@/i18n/guides';
import { letterWords } from '@/i18n/letters';
import { returnWords } from '@/i18n/returning';
import { writingWords } from '@/i18n/writing';
import { listen, plain } from '../guides/listen';
import { guide, type GuideId } from '../guides/library';
import { answerSum, type Given, type SumAnswer } from '../guides/sum-answer';
import type { SumKind } from '../guides/sum-kinds';
import { LETTER_KINDS, type LetterKind } from '../letters/kinds';
import { adIn, hasCondition, lacksInAd, refused, sells, type Ad, type AdSlot } from './ad';
import { agendaIn, type AgendaDay } from './agenda';
import { aidIn, type AidQuestion } from './aid';
import { hear } from './hear';
import { FIRST, guideOf, paperOf, type Alarm, type Intent } from './intents';
import { againIn, countryIn, dayIn, hourIn, iso, read, soonIn, type Again } from './read';
import { reckon } from './math';
import { homeIn, returnIn, type ReturnQuestion } from './returning';
import { birthdayTold, greetIn, type GreetOrder } from './greet';
import { papersIn } from './papers';
import { posterIn, type PosterOrder } from './poster';
import { batchIn, type BatchOrder } from './batch';
import { cutsIn, type CutsOrder } from './cuts';
import { busIn, type BusSaid } from './bus';
import { planIn } from './plans';
import { turnIn, type TurnSaid } from './turns';
import { askedOfBook, coinOf, correct, lacks, noteIn, type BookQuestion, type Lacks, type Noted } from './notebook';
import { missing, paidByDay, understand, type Slot } from './sums-in-words';
import { todayIn, type TodaySaid } from './today';
import { togetherIn, type TogetherSaid } from './together';
import { expiryDay, expiryIn, wentIn, type Expires, type ExpiryOrder, type Went } from './dates';
import { journeyIn, placeSaid, timeIn, type JourneyOrder, type Trip } from './journey';
import { listIn, type ListOrder } from './list';
import { check, messageIn, speaksOfHarm, type Checked } from './scam';
import { capital, DIGITS, firstOf, placeIn, words } from './text';
import { foodAsked, type FoodQuestion } from '../../prices/foods';
import { inMessage, isPlace, mainOf } from '@/server/search/understand';

/**
 * A conversation with Roxi in writing: what to say next, given what was said. It decides and does nothing (reply.ts looks
 * things up and keeps them), it remembers nothing between two calls, and the same messages always give the same answer:
 * whoever calls it gives the last messages of the person, and it goes over them again. So nothing is stored anywhere, and
 * the website and WhatsApp talk in the same way.
 */
export type Place = 'web' | 'whatsapp';
export type About = { locale: Locale; today: Date; /** Where they are, if it is known: their profile, or the number they write from. */ country?: string; place: Place; /** She had just asked how this went. */ went?: string };

export type SearchScope = 'mercadito' | 'animals' | 'work' | 'services';
export type Say =
  | { do: 'ask'; sum: SumKind; guide: GuideId; slot: Slot; again: boolean; first: boolean; /** What they told already. */ given: Given; /** They do not know exactly, or they are paid by the day. */ why?: 'unsure' | 'by_day' }
  | { do: 'sum'; sum: SumKind; guide: GuideId; given: Given; answer: SumAnswer }
  | { do: 'no_sum'; sum: SumKind; guide: GuideId }
  | { do: 'guide'; id: GuideId; country?: string }
  | { do: 'ask_country'; id: GuideId; again: boolean }
  | { do: 'paper'; kind: LetterKind; given: Record<string, string> }
  | { do: 'search'; scope: SearchScope; query: string; place?: string }
  | { do: 'price'; query: string; place?: string }
  /** What something basic costs, by the office of their country (domains/prices). */
  | ({ do: 'food' } & FoodQuestion)
  /** What a government gives (aid.ts). `again`: she did not understand for whom it is. */
  | ({ do: 'aid'; again?: true } & AidQuestion)
  /** They came back to their country, or wait for somebody who does (returning.ts). */
  | ({ do: 'return' } & ReturnQuestion)
  /** A time by appointment (turns.ts). `said`: their own words, for the sheet. */
  | ({ do: 'turn'; said: string } & TurnSaid)
  /** Which bus, by where it passes and until what time (bus.ts). */
  | { do: 'bus'; said: BusSaid }
  /** What Yavaya does for a business, and what it costs (plans.ts). */
  | { do: 'plans' }
  /** A video with somebody's name (greet.ts). */
  | ({ do: 'greet' } & GreetOrder)
  /** Photos of papers, into one PDF (papers.ts). */
  | { do: 'papers' }
  /** A picture ready to post or to print (poster.ts). */
  | ({ do: 'poster' } & PosterOrder)
  /** How to cut rods, pipes or wood (cuts.ts). */
  | ({ do: 'cuts' } & CutsOrder)
  /** How many come out of what there is, and what to buy for more (batch.ts). */
  | ({ do: 'batch' } & BatchOrder)
  /** Arriving well (journey.ts). `sure`: they said yes to what she understood. */
  | { do: 'journey'; order: JourneyOrder; sure: boolean }
  | { do: 'ask_journey'; trip: Trip; what: 'where' | 'when'; again: boolean }
  /** Papers that run out, and how something went (dates.ts). */
  | { do: 'expires'; order: ExpiryOrder; sure: boolean }
  | { do: 'ask_expires'; about: Expires; again: boolean }
  | { do: 'went'; how: Went }
  /** Work and food for today (today.ts). */
  | { do: 'today'; said: TodaySaid }
  /** A whole sack between several neighbours (together.ts). */
  | { do: 'together'; said: TogetherSaid }
  | { do: 'choose'; options: readonly Intent[] }
  | { do: 'ask_remind'; what: 'title' | 'when'; again: boolean }
  | { do: 'remind'; title: string; day: string; hour: string; soon?: number; repeat: 'none' | Again; sure: boolean }
  | { do: 'remember'; text: string; sure: boolean }
  | { do: 'ask_remember' }
  /** What they have today, tomorrow or at all (agenda.ts). */
  | { do: 'agenda'; day: AgendaDay }
  | { do: 'memory'; /** What they asked about, in their words. */ about: string }
  | { do: 'forget' }
  | { do: 'danger'; what: Alarm; country?: string }
  /** `help`: they do not know how much to ask for it. */
  | { do: 'ask_ad'; ad: Ad; slot: AdSlot; again: boolean; first: boolean; help?: true }
  | { do: 'ad'; ad: Ad; first: boolean }
  | { do: 'no_ad' }
  | { do: 'ask_note'; noted: Noted; what: Lacks; again: boolean }
  | { do: 'note'; noted: Noted; sure: boolean }
  | ({ do: 'book' } & BookQuestion)
  /** Told when something like it is published. */
  | ({ do: 'watch'; sure: boolean } & Wanted)
  | { do: 'ask_watch' }
  /** A message that somebody was sent. `told`: what they answered when she asked what it wants of them. `alarm`: it speaks of somebody in danger. `of`: the message itself, when it is one and not what they tell of it. */
  | { do: 'scam'; checked: Checked; of?: string; told?: Told; alarm?: true }
  | { do: 'ask_scam' }
  /** The shopping list (list.ts). */
  | { do: 'list'; order: ListOrder }
  | { do: 'words'; key: 'hello' | 'thanks' | 'bye' | 'who' | 'can_do' | 'yavaya' | 'tokens' | 'my_ads' | 'human' | 'weather' | 'news' | 'health' | 'my_account' | 'sorry' | 'asks_seller' | 'no_shop' | 'legal' | 'stop' | 'ok' | 'other' }
  /** "25 × 14 = 350". */
  | { do: 'math'; line: string }
  | { do: 'date'; /** How long until this day. */ to?: string; hour: boolean }
  | { do: 'lost' };

/** What the message asks of them, in their own words: with this, no sign is needed. */
export type Told = 'money' | 'code' | 'nothing';
export type Wanted = { query: string; place?: string; most?: string; currency?: string; scope: 'mercadito' | 'work' };

type State = {
  country?: string;
  /** What they write now is the answer to "¿cómo te fue?". */
  asked?: true;
  /** The ad they are writing with her, finished or not. */
  ad?: Ad;
  /** What she is about to write in their notebook. */
  noted?: Noted;
  /** The sum they are in the middle of, and what is known of it. */
  sum?: { kind: SumKind; guide: GuideId; given: Given; slot: Slot | null };
  /** The guide that waits for a country. */
  waits?: GuideId;
  last?: Intent;
  reminder?: { title: string; day?: string; hour?: string; asked: 'title' | 'when' | 'sure' };
  fact?: string;
  /** What they had written when she asked "is it one of these?": the button they press is about that. */
  doubt?: { text: string; options: readonly Intent[] };
  say: Say;
};

/** From here on she goes ahead; under it she asks. Of what she had never seen, 96 in 100 of these were right (docs/roxi/WRITING.md). */
const SURE = 0.5;
/** Or when it is this many times likelier than the next one. */
const [CLEAR, CLEAR_FROM] = [3, 0.28];
/** Worth offering as "is it this?". */
const [MAYBE, FAINT] = [0.12, 0.05];
/** Enough to leave a question half answered and talk about something else. */
const CHANGED = 0.6;
const [A_FEW, QUITE] = [3, 0.85];

const YES = ['si', 'sip', 'claro', 'dale', 'ok', 'okay', 'va', 'yes', 'correcto', 'exacto', 'guardalo', 'guardala', 'hacelo', 'hazlo', 'perfecto', 'esta bien', 'por favor', 'de acuerdo'];
/** Matches "👍" and "✅"; rejects "👎". Tester: https://regex101.com/?flavor=javascript&flags=u&regex=%5B%F0%9F%91%8D%F0%9F%91%8C%E2%9C%85%E2%9C%94%5D */
const THUMBS = /[👍👌✅✔]/u;
export const NO = ['no', 'nop', 'nel', 'cancelar', 'cancela', 'dejalo', 'dejalo asi', 'mejor no', 'nada', 'olvidalo', 'ninguna', 'ninguno'];
const OTHER = ['otra cosa', 'something else', 'no es eso', 'no era eso', 'ninguna de esas', 'none of these'];
/** What may go along with a yes or a no. Anything else is something else: "sí, pero a las 6" is not yet a yes, and "no sé" is not a no. */
const ALONG = new Set('gracias muchas por favor porfa porfavor roxi esta bien claro dale asi ahora ya correcto perfecto exacto guardalo guardala hacelo hazlo eso es ok mejor gracias mismo todo please thanks thank you save it'.split(' '));
/** The whole message is one of these, with or without a word of courtesy. */
export const only = (text: string, words: readonly string[]): boolean => {
  const said = listen(text).map(({ letters }) => letters);
  return words.some((word) => { const parts = word.split(' '); return parts.every((part, i) => said[i] === part) && said.slice(parts.length).every((rest) => ALONG.has(rest)); });
};
export const UNSURE = ['no se', 'no lo se', 'no me acuerdo', 'no recuerdo', 'ni idea', 'no estoy seguro', 'no estoy segura', 'no tengo idea', 'pues no se', 'i dont know', 'i don t know', 'not sure'];

/** The sums that are what the guide is for. The rest of the guides offer theirs with a button. */
const SUM_FIRST: readonly GuideId[] = ['year_end_pay', 'leaving_job', 'savings_goal', 'loan_cost', 'pricing', 'split_bill', 'unit_price'];

/** A button under an answer says the name of a thing: whoever presses it means exactly that. */
export function named(text: string, locale: Locale): Intent | null {
  const said = plain(text.trim());
  const guides = Object.entries(guidesContent(locale).guides).find(([, words]) => plain(words.title) === said);
  if (guides) return guides[0] as Intent;
  if (plain(writingWords(locale).search.button) === said) return 'search';
  const { kinds } = letterWords(locale);
  const paper = LETTER_KINDS.find((kind) => plain(kinds[kind].title) === said);
  return paper ? (paper === 'resignation' ? 'resignation_letter' : `paper:${paper}` as Intent) : null;
}

/** "La segunda", "2": which of the ones she offered. -1 when it is none. */
const ORDINALS = [['1', 'uno', 'una', 'primero', 'primera', 'first'], ['2', 'dos', 'segundo', 'segunda', 'second'], ['3', 'tres', 'tercero', 'tercera', 'ultimo', 'ultima', 'third']];
const ordinal = (text: string): number => { const said = listen(text).map(({ letters }) => letters).filter((word) => !['la', 'el', 'opcion', 'the'].includes(word)); return said.length === 1 ? ORDINALS.findIndex((names) => names.includes(said[0]!)) : -1; };

const pets = ['adoptar', 'adopcion', 'adopt'];
const helpers = ['fontanero', 'plomero', 'electricista', 'albanil', 'carpintero', 'mecanico', 'pintor', 'soldador', 'ninera', 'costurera', 'jardinero', 'cerrajero', 'plumber', 'electrician'];
/** What says that they look for something, and not what. */
const ASIDE = new Set('hola buenas buenos dias tardes noches roxi por favor busco buscame buscar ando buscando necesito ocupo quiero quisiera quiere das dan dame puedes podes manana ver viendo comprar compro consigo conseguir encuentro encontrar encontrame mostrame muestrame hay habra tienen venden vende vendan venda venta quien quienes que alguien sabe si donde cuanto cuesta vale cuestan valen precio una un uno unos unas el la los las lo de del segunda mano usado usada usados usadas barato barata baratos baratas bueno buena bonito urge urgente me mi mis para por aqui algun alguna algo puedo a al y o con no pase mas looking for buy a an the i want need where can some vendo pido puedo pedir es normal le pongo pongo como estan anda en cual valor tiene esta esto este sera caro ofrecen plazos cuotas credito contado abonos regalado adoptar adopcion adopt how much is are of does cost costs price worth used'.split(' '));
const MONEY = new Set(['dolares', 'dolar', 'cordobas', 'cordoba', 'lempiras', 'lempira', 'quetzales', 'quetzal', 'colones', 'pesos', 'balboas', 'usd', 'mil', 'varos', 'pisto', 'menos', 'hasta', 'maximo', 'dollars']);
const SEEK = new Set(['busco', 'buscando', 'busca', 'venden', 'vende', 'vendan', 'comprar', 'compro', 'hay', 'consigo', 'conseguir', 'encuentro', 'encontrar', 'tienen', 'quiero', 'necesito', 'ocupo', 'adoptar', 'buscame', 'mostrame', 'muestrame']);

/** Said anywhere, and said at the beginning: "hay" in the middle of a story asks for nothing. */
const LOOKS_FOR = ['busco', 'buscame', 'ando buscando', 'estoy buscando', 'quiero comprar', 'looking for'];
const ASKS_FOR = ['quiero una', 'quiero un', 'necesito', 'ocupo', 'hay', 'venden', 'tienen', 'quien vende', 'donde venden', 'donde hay', 'mostrame', 'muestrame', 'i need', 'i want'].map((said) => said.split(' '));
const NOT_TO_BUY = new Set(['vender', 'vendo', 'vendi', 'reparar', 'arreglar', 'pagar', 'prestado', 'prestada', 'prestamo', 'avisame', 'deuda', 'sell']);
/** "Necesito una lavadora de menos de C$8,000": a thing that has a name, and how it has to be. Said so, it is a search and nothing else. */
function seeksWithLimits(text: string): boolean {
  const said = words(text).map((word) => plain(word)).filter((word) => !MANNERLY.has(word));
  if ((!firstOf(said, LOOKS_FOR) && !ASKS_FOR.some((cue) => cue.every((word, i) => said[i] === word))) || said.some((word) => NOT_TO_BUY.has(word))) return false;
  const look = inMessage(text);
  const main = mainOf(look);
  return main !== undefined && main.thing && !main.deed && look.parts.some(({ kind }) => kind !== 'cheapest');
}
const MANNERLY = new Set(['hola', 'buenas', 'buenos', 'dias', 'tardes', 'noches', 'roxi', 'y', 'oye', 'hello', 'hi', 'por', 'favor']);

/** What asks what something costs. "¿A cuánto vendo…?" asks another thing: what to ask for their own. */
const COSTS = ['cuanto cuesta', 'cuanto cuestan', 'cuanto vale', 'cuanto valen', 'cuanto sale', 'cuanto salen', 'a cuanto esta', 'a cuanto estan', 'a como esta', 'a como estan', 'en cuanto esta', 'en cuanto estan', 'que precio tiene', 'que precio tienen', 'precio de', 'precio del', 'precios de', 'how much is', 'how much are', 'price of'].map((said) => said.split(' '));
/** Work and trips, which have names too and no ads to compare. Matches "mecanico" and "bus"; rejects "moto". Tester: https://regex101.com/?flavor=javascript&regex=%5E%28%3F%3Aplomer%7Cfontaner%7Celectricist%7Calban%7Cconstructor%7Cmaestro%7Ccarpinter%7Cebanist%7Cpintor%7Cherrer%7Cmecanic%7Ctaller%7Cjardiner%7Ccostur%7Cmodist%7Csastre%7Cniner%7Cnana%7Cdomestic%7Cemplead%7Casistent%7Cayudant%7Climpieza%7Caseo%7Cmeser%7Ccamarer%7Csalon%7Ccociner%7Cchofer%7Cconductor%7Cmotorist%7Cvigilant%7Cguardia%7Cguarda%24%7Cpeluquer%7Cbarber%7Cestilist%7Cuna%7Cmanicur%7Cacrilic%7Cpedicur%7Cmudanza%7Cflete%7Cacarreo%7Cmandad%7Cdomicilio%7Cenvio%7Crepartidor%7Cvendedor%7Cdependient%7Ccajer%7Ccontad%7Cabogad%7Cnotari%7Cviaje%7Craid%7Caventon%7Cjalon%7Cbus%24%7Cautobus%7Cmicrobus%29 */
const WORK_OR_TRIP = /^(?:plomer|fontaner|electricist|alban|constructor|maestro|carpinter|ebanist|pintor|herrer|mecanic|taller|jardiner|costur|modist|sastre|niner|nana|domestic|emplead|asistent|ayudant|limpieza|aseo|meser|camarer|salon|cociner|chofer|conductor|motorist|vigilant|guardia|guarda$|peluquer|barber|estilist|una|manicur|acrilic|pedicur|mudanza|flete|acarreo|mandad|domicilio|envio|repartidor|vendedor|dependient|cajer|contad|abogad|notari|viaje|raid|aventon|jalon|bus$|autobus|microbus)/;
/** Something to be done: "¿cuánto cuesta mandar una moto?" is not about the moto. Matches "mandar"; rejects "moto". Tester: https://regex101.com/?flavor=javascript&regex=%5Ba-z%5D%7B2%7D%28%3F%3Aar%7Cer%7Cir%29%24 */
const DOING = /[a-z]{2}(?:ar|er|ir)$/;
/** "¿Cuánto cuesta una refri?": the thing decides, and not what else is known of a fridge, as the light it spends. */
function thingPriced(text: string): boolean {
  const said = words(text).map((word) => plain(word));
  if (!COSTS.some((cue) => said.some((_, i) => cue.every((part, k) => said[i + k] === part)))) return false;
  const [first, ...rest] = inMessage(text).groups;
  return Boolean(first?.thing && !first.deed && !WORK_OR_TRIP.test(plain(first.said)) && !rest.some((group) => group.deed || (!group.thing && DOING.test(plain(group.said)))));
}

/** "busco una refri usada en León" → what, and where. */
export function lookedFor(text: string, seek = true): { query: string; place?: string } {
  const all = words(text);
  // "Vi el número en la página, ¿venden motos?": what they look for comes after the verb.
  const from = text === '' || !seek ? 0 : all.reduce((last, word, i) => (SEEK.has(plain(word)) && all.slice(i + 1).some((rest) => !ASIDE.has(plain(rest))) ? i + 1 : last), 0);
  const raw = all.slice(from);
  const said = raw.map((word) => plain(word));
  const found = placeIn(raw);
  const [where, end, place] = found ? [found.from, found.end, found.name] : [-1, 0, ''];
  // A price or a year is not part of the name of a thing: "de 32 pulgadas" is.
  const query = raw.filter((_, i) => !(where >= 0 && i >= where && i < end) && !ASIDE.has(said[i]!) && !MONEY.has(said[i]!) && !(DIGITS.test(said[i]!) && (Number(said[i]) >= 100 || MONEY.has(said[i + 1] ?? '')))).slice(0, 5).join(' ');
  return { query, ...(place ? { place } : {}) };
}

/** What asks for a reminder or to be remembered, without what it is about. The longest first. */
const ORDERS = ['que no se me olvide que', 'que no se me olvide', 'no me dejes olvidar que', 'no me dejes olvidar', 'para que sepas que', 'para que sepas', 'quiero que recuerdes que', 'quiero que sepas que', 'quiero que me recuerdes', 'me podes recordar', 'me puedes recordar', 'podes avisarme', 'puedes avisarme', 'necesito que me recuerdes', 'haceme acordar de', 'haceme acordar', 'hazme acordar de', 'hazme acordar', 'ponme un recordatorio para', 'ponme un recordatorio', 'poneme un recordatorio para', 'poneme un recordatorio', 'poneme una alarma para', 'poneme una alarma', 'pone un aviso para', 'recordatorio para', 'recordame que', 'recordame', 'recuerdame que', 'recuerdame', 'avisame que', 'avisame', 'acordame de', 'acordame', 'agendame', 'remind me to', 'remind me', 'acordate que', 'acordate de que', 'acuerdate que', 'acuerdate de que', 'recorda que', 'recuerda que', 'guarda que', 'guardame este dato', 'guarda este dato', 'anota que', 'anotate que', 'apunta que', 'memoriza que', 'aprendete que', 'no olvides que', 'remember that', 'tene presente que', 'ten presente que', 'te cuento que', 'recordamelo', 'recordalo', 'acordate', 'que no se te olvide'].sort((a, b) => b.length - a.length).map((order) => order.split(' '));
const EDGES = new Set(['que', 'de', 'el', 'a', 'para', 'y', 'en', 'por', 'favor', 'del', 'al', 'los', 'cada', 'hola', 'roxi', 'todos', 'las', 'la']);

function withoutOrder(raw: string[]): string[] {
  const said = raw.map((word) => plain(word));
  for (const order of ORDERS) {
    const at = said.findIndex((_, i) => order.every((word, k) => said[i + k] === word));
    if (at >= 0) return [...raw.slice(0, at), ...raw.slice(at + order.length)];
  }
  return raw;
}
const CLOCK_WORDS = new Set(['tarde', 'noche', 'madrugada', 'mediodia', 'am', 'pm', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado', 'domingo', 'hoy', 'manana', 'pasado', 'dentro', 'cada', 'mes', 'semana', 'ano', 'dia', 'dias', 'todos', 'proximo', 'proxima', 'tomorrow', 'today', 'laborales', 'habiles', 'noches', 'tardes', 'mananas', 'todas', 'temprano', 'tempranito', 'early']);
/** Leaves out the words that said when: "pagar la luz mañana a las 5 de la tarde" is "pagar la luz". */
function whatFor(text: string, today: Date): string {
  const raw = withoutOrder(words(text));
  const bare = raw.join(' ');
  const { pieces, quantities } = read(bare);
  const day = dayIn(bare, today, 'future');
  const gone = new Set(day?.used ?? []);
  quantities.forEach(({ at, end, unit, before, after }) => {
    const clock = ['las', 'la'].includes(before[0] ?? '') || ['am', 'pm'].includes(after[0] ?? '') || unit === 'hour' || unit === 'minute' || (unit === 'day' && ['en', 'dentro'].includes(before[0] ?? '')) || ['dias', 'dia'].includes(before[0] ?? '') || gone.has(at);
    if (!clock) return;
    for (let i = at; i < end + (unit ? 1 : 0); i += 1) gone.add(i);
    if (['las', 'la', 'en', 'dias', 'dia', 'cada', 'every'].includes(before[0] ?? '')) gone.add(at - 1);
    if (['a', 'los', 'el'].includes(before[1] ?? '')) gone.add(at - 2);
  });
  pieces.forEach((piece, i) => {
    if (!CLOCK_WORDS.has(piece) && !piece.includes(':')) return;
    gone.add(i);
    // "de la tarde", "el viernes", "a las 5:30", "cada mes".
    for (let back = i - 1; back >= 0 && ['de', 'la', 'el', 'los', 'las', 'a', 'cada', 'en', 'este', 'por'].includes(pieces[back]!); back -= 1) gone.add(back);
  });
  const kept = raw.filter((_, i) => !gone.has(i));
  while (kept.length && EDGES.has(plain(kept[0]!))) kept.shift();
  while (kept.length && EDGES.has(plain(kept[kept.length - 1]!))) kept.pop();
  const title = kept.join(' ');
  return capital(title);
}

const MORNING = '09:00';
function reminderFrom(text: string, about: About, known: State['reminder']): NonNullable<State['reminder']> & { soon?: number } {
  const again = againIn(text);
  const apart = again?.startsWith('h') ? Number(again.slice(1)) : 0;
  // "Cada 8 horas", without an hour: whoever says it has just had the first one.
  const soon = soonIn(text) ?? (apart && !hourIn(text) ? apart * 60 : null);
  // "Cada mes el 5" has a day even when no month was said.
  const monthDay = again === 'monthly' ? read(text).quantities.find(({ value, unit, money }) => !unit && !money && value >= 1 && value <= 31)?.value : undefined;
  const next = monthDay ? new Date(Date.UTC(about.today.getUTCFullYear(), about.today.getUTCMonth() + (monthDay <= about.today.getUTCDate() ? 1 : 0), monthDay)) : null;
  const hour = hourIn(text) ?? known?.hour;
  const day = next ?? dayIn(text, about.today, 'future')?.date ?? (['daily', 'weekdays'].includes(again ?? '') || apart || (hour && !known?.day) ? about.today : null);
  return { title: known?.title || whatFor(text, about.today), ...(day ? { day: iso(day) } : known?.day ? { day: known.day } : {}), ...(hour ? { hour } : {}), asked: 'sure', ...(soon ? { soon, day: iso(about.today) } : {}) };
}

function remind(text: string, state: State, about: About): State {
  const reminder = reminderFrom(text, about, state.reminder);
  const again = againIn(text);
  const base = { ...state, sum: undefined, waits: undefined, fact: undefined, last: 'remind' as const };
  if (!reminder.title) return { ...base, reminder: { ...reminder, asked: 'title' }, say: { do: 'ask_remind', what: 'title', again: state.reminder?.asked === 'title' } };
  if (!reminder.day) return { ...base, reminder: { ...reminder, asked: 'when' }, say: { do: 'ask_remind', what: 'when', again: state.reminder?.asked === 'when' } };
  return { ...base, reminder, say: { do: 'remind', title: reminder.title, day: reminder.day, hour: reminder.hour ?? MORNING, ...(reminder.soon ? { soon: reminder.soon } : {}), repeat: again ?? 'none', sure: false } };
}

const ABOUT_MONEY: readonly LetterKind[] = ['receipt', 'debt_deal', 'pay_claim'];
const COINS: Readonly<Record<string, string>> = { ni: 'NIO', gt: 'GTQ', hn: 'HNL', cr: 'CRC', pa: 'USD', sv: 'USD', mx: 'MXN' };

function work(kind: SumKind, id: GuideId, given: Given, state: State, about: About, asked?: { slot: Slot | null; answered: boolean; why?: 'unsure' | 'by_day' }): State {
  const slot = missing(kind, given);
  const base: State = { ...state, waits: undefined, reminder: undefined, fact: undefined, last: id, country: given.country ?? state.country, say: state.say };
  if (slot) return { ...base, sum: { kind, guide: id, given, slot }, say: { do: 'ask', sum: kind, guide: id, slot, again: asked?.slot === slot && !asked.answered, first: !asked, given, ...(asked?.why ? { why: asked.why } : {}) } };
  const answer = answerSum(kind, given, about.locale, about.today);
  return { ...base, sum: { kind, guide: id, given, slot: null }, say: answer ? { do: 'sum', sum: kind, guide: id, given, answer } : { do: 'no_sum', sum: kind, guide: id } };
}

/** "Necesito 2000 para mañana" asks for the guide; with an offer, or asking how much, for the sum. */
const HOW_MUCH = ['cuanto', 'cuanta', 'interes', 'intereses', 'conviene', 'cuesta', 'calcular', 'calcula', 'cuentas', 'cuenta', 'worth', 'interest', 'much'];
const OFFERED = ['prestan', 'presta', 'prestaron', 'ofrecen', 'ofrece', 'ofrecieron', 'aprobaron', 'dan', 'lend'];
const worthASum = (text: string): boolean => read(text).quantities.length > 1 || listen(text).some(({ letters }) => HOW_MUCH.includes(letters) || (OFFERED.includes(letters) && read(text).quantities.length > 0));

const HOURS = ['hora', 'horas', 'time'];
/** An order is an order, whatever it is about: "anotá que le debo 500 a don Juan" is to be remembered, and not advice about debts. */
const ORDERED: ReadonlyArray<readonly [Intent, readonly string[]]> = [
  ['remind', ['recordame', 'recuerdame', 'avisame', 'acordame', 'haceme acordar', 'hazme acordar', 'poneme un recordatorio', 'ponme un recordatorio', 'poneme una alarma', 'ponme una alarma', 'remind me', 'no me dejes olvidar', 'que no se me olvide']],
  ['remember', ['acordate que', 'acordate de que', 'acuerdate que', 'acuerdate de que', 'anota que', 'anotate que', 'apunta que', 'guarda que', 'recorda que', 'recuerda que', 'memoriza que', 'no olvides que', 'remember that', 'quiero que sepas que', 'quiero que recuerdes que', 'aprendete que']],
];
const COURTESIES = ['hola', 'roxi', 'buenas', 'buenos', 'dias', 'tardes', 'noches', 'por', 'favor', 'porfa', 'porfavor', 'oye', 'mira', 'hey', 'hi', 'please', 'y', 'tambien'];
/** Whoever does not want to be written to is heard, however they say it. */
const STOP = ['no me escriban', 'no me escriba mas', 'no me escribas mas', 'dejen de escribirme', 'dejen de mandarme', 'dejen de mandar', 'no me manden', 'no me mande mas', 'saquenme', 'saqueme de', 'borren mi numero', 'quiten mi numero', 'no quiero recibir', 'ya no quiero mensajes', 'unsubscribe'];
function ordered(text: string): Intent | null {
  const said = words(text).map((word) => plain(word));
  while (said.length && COURTESIES.includes(said[0]!)) said.shift();
  const start = said.join(' ');
  if (start === 'stop' || STOP.some((order) => ` ${start} `.includes(` ${order} `))) return 'stop';
  return ORDERED.find(([, orders]) => orders.some((order) => start === order || start.startsWith(`${order} `)))?.[0] ?? null;
}

/** Of the orders to remember, those that are for a notebook. */
const WRITE_DOWN = ['anota', 'anotate', 'anotame', 'apunta', 'apuntate', 'apuntame'];

const isAlarm = (what: Intent): what is Alarm => what in FIRST;

/** Starts on something. */
function begin(what: Intent, text: string, state: State, about: About): State {
  const country = state.country;
  const clean: State = { country, last: what, say: { do: 'lost' } };
  const paper = paperOf(what);
  const id = guideOf(what);
  if (isAlarm(what)) return { ...clean, say: { do: 'danger', what, ...(country ? { country } : {}) } };
  if (paper) return { ...clean, say: { do: 'paper', kind: paper, given: known(paper, text, country) } };
  // The button and "quiero vender mi moto" write the ad; "nadie me compra" is for the guide.
  if (id === 'sell' && (text === '' || sells(text, true))) return advertise(text, clean);
  if (id) {
    const { sum, facts, letter } = guide(id);
    if (sum && (SUM_FIRST.includes(id) || (sum === 'power' && read(text).quantities.some(({ watts }) => watts))) && !(id === 'loan_cost' && !worthASum(text))) return work(sum, id, understand(sum, text, {}, { today: about.today, country }), clean, about);
    if (id === 'resignation_letter' && letter) return { ...clean, say: { do: 'paper', kind: letter, given: known(letter, text, country) } };
    // "¿Será una estafa?": she asks to see it. What they already told of it may be enough.
    if (id === 'scam_check' || (id === 'job_scam' && text !== '')) {
      const seen = text ? check(text) : null;
      return { ...clean, say: seen && seen.signs.length ? { do: 'scam', checked: seen } : id === 'job_scam' ? { do: 'guide', id, ...(country ? { country } : {}) } : { do: 'ask_scam' } };
    }
    if (id === 'find_work') return { ...clean, say: { do: 'search', scope: 'work', ...lookedForWork(text) } };
    if (id === 'fair_price') { const { query, place } = lookedFor(text); if (query) return { ...clean, say: { do: 'price', query, ...(place ? { place } : {}) } }; }
    // Prices and telephones are of a country.
    if (facts && !['storm', 'scam', 'border', 'child_travel'].includes(facts) && !country) return { ...clean, waits: id, say: { do: 'ask_country', id, again: false } };
    return { ...clean, say: { do: 'guide', id, ...(country ? { country } : {}) } };
  }
  switch (what) {
    case 'search': {
      // The price and the "que no sea usada" go with it, in their own words: the search reads them (server/search).
      const { bare, limits } = inMessage(text);
      const { query: thing, place } = lookedFor(bare);
      const query = thing && limits ? `${thing} ${limits}` : thing;
      const said = listen(text).map(({ letters }) => letters);
      const scope: SearchScope = said.some((word) => pets.includes(word)) ? 'animals' : said.some((word) => helpers.includes(word)) ? 'services' : 'mercadito';
      return { ...clean, say: { do: 'search', scope, query, ...(place ? { place } : {}) } };
    }
    case 'remind': return remind(text, { ...clean }, about);
    case 'remember': {
      const fact = withoutOrder(words(text)).join(' ').trim();
      return fact.split(' ').length >= 2 ? { ...clean, fact, say: { do: 'remember', text: capital(fact), sure: false } } : { ...clean, fact: '', say: { do: 'ask_remember' } };
    }
    case 'what_you_know': return { ...clean, say: { do: 'memory', about: text } };
    case 'forget': return { ...clean, say: { do: 'forget' } };
    case 'date': {
      const to = dayIn(text, about.today, 'future')?.date;
      return { ...clean, say: { do: 'date', hour: listen(text).some(({ letters }) => HOURS.includes(letters)), ...(to && to > about.today ? { to: iso(to) } : {}) } };
    }
    default: return { ...clean, say: { do: 'words', key: what as Extract<Say, { do: 'words' }>['key'] } };
  }
}

// Selling -----------------------------------------------------------------------
/** Goes on with an ad: asks for what is missing, or shows it finished. */
function goOn(ad: Ad, state: State, { asked, first = false }: { asked?: { slot: AdSlot; answered: boolean }; first?: boolean } = {}): State {
  const slot = lacksInAd(ad);
  const base: State = { country: state.country, ad, last: 'sell', say: state.say };
  return { ...base, say: slot ? { do: 'ask_ad', ad, slot, again: asked?.slot === slot && !asked.answered, first } : { do: 'ad', ad, first: asked !== undefined || first } };
}
function advertise(text: string, state: State): State {
  if (refused(text)) return { country: state.country, last: 'sell', say: { do: 'no_ad' } };
  return goOn(adIn(text), state, { first: true });
}
const NOTHING_MORE = ['nada', 'nada mas', 'ninguna', 'ninguno', 'eso es todo', 'es todo', 'asi esta bien', 'listo', 'ya', 'solo eso', 'gracias', 'nothing else', 'nothing', 'that is all'];
const LATER = ['despues', 'luego', 'lo pongo despues', 'lo pongo yo', 'yo lo pongo', 'despues lo pongo', 'mas tarde', 'sin precio', 'a convenir', 'later'];
const HOW_MUCH_TO_ASK = ['cuanto', 'cuanta', 'que precio', 'a como', 'how much', 'aconsejas', 'recomiendas', 'recomendas', 'sugeris', 'sugieres'];
const ADD = ['agregale que', 'agrega que', 'agregale', 'agrega', 'ponele que', 'ponle que', 'anadele que', 'anade que', 'escribile que', 'decile que', 'dile que', 'tambien tiene', 'add that', 'add'];
const PRICED = ['precio', 'mejor en', 'mejor a', 'ponelo en', 'ponlo en', 'ponela en', 'ponla en', 'bajale', 'bajalo', 'subile', 'subelo', 'dejalo en', 'dejala en', 'en', 'a', 'price'];
const RENAME = ['el titulo es', 'cambia el titulo a', 'cambiale el titulo a', 'ponele de titulo', 'ponle de titulo', 'titulo', 'the title is'];
const SHORT = 9;

/** What they say while she writes the ad with them, or null when they have gone on to something else. */
function aboutTheAd(before: State, state: State, text: string, top: { what: Intent; sure: number }, about: About): State | null {
  const ad = before.ad!;
  const { ad: says } = writingWords(about.locale);
  const said = words(text).map((word) => plain(word));
  const is = (word: string) => plain(text.trim()) === plain(word);
  // A sum in the middle of it ("25 por 40") does not end it.
  const slot = before.say.do === 'ask_ad' ? before.say.slot : before.say.do === 'math' ? lacksInAd(ad) : null;
  if (slot) {
    if (slot === 'more') {
      if (is(says.nothing) || only(text, NO) || only(text, NOTHING_MORE)) return goOn({ ...ad, more: '' }, state, { asked: { slot, answered: true } });
      return text.includes('?') && top.sure >= SURE ? null : goOn(adIn(text, ad, 'more'), state, { asked: { slot, answered: true } });
    }
    if (only(text, NO)) return { country: state.country, say: { do: 'words', key: 'ok' } };
    if (slot === 'price') {
      if (is(says.later) || only(text, LATER)) return goOn({ ...ad, price: '' }, state, { asked: { slot, answered: true } });
      if (only(text, UNSURE) || (firstOf(said, HOW_MUCH_TO_ASK) && !read(text).quantities.length)) return { ...state, ad, last: 'sell', say: { do: 'ask_ad', ad, slot, again: false, first: false, help: true } };
    }
    // "¿Cuánto pides?", and they say more of the thing: "génesis 2019", "es automática".
    const numbers = read(text).quantities;
    const isDetail = slot === 'price' && said.length <= SHORT && top.sure < CHANGED && !(text.includes('?')) && (numbers.length === 0 ? !firstOf(said, UNSURE) : said.length > 1 && numbers.every(({ value, money, before: lead }) => !money && value >= 1950 && value <= 2035 && !PRICED.includes(lead[0] ?? '')));
    if (isDetail) return goOn((ad.what ?? '').split(' ').length <= 2 && said.length <= A_FEW + 1 ? { ...ad, what: `${ad.what} ${words(text).join(' ')}` } : { ...ad, more: capital([ad.more, text.trim()].filter(Boolean).join(', ')) }, state, { asked: { slot, answered: true } });
    const now = adIn(text, ad, slot);
    const answered = slot === 'price' ? now.price !== undefined : slot === 'condition' ? now.condition !== undefined : now.what !== undefined;
    // Another subject, said clearly, and not an answer.
    if (top.what !== 'sell' && ((!answered && top.sure >= CHANGED) || (slot === 'what' && top.sure >= QUITE && top.what !== 'search'))) return null;
    return goOn(now, state, { asked: { slot, answered } });
  }
  if (before.say.do !== 'ad' || said.length > SHORT * 2) return null;
  // The ad is written: "el precio es 180", "agregale que tiene garantía".
  const add = firstOf(said, ADD);
  if (add && add.at <= 1 && said.length > add.end) return goOn({ ...ad, more: capital([ad.more, words(text).slice(add.end).join(' ')].filter(Boolean).join(', ')) }, state, { first: false });
  const renamed = firstOf(said, RENAME);
  if (renamed && said.length > renamed.end) return goOn({ ...ad, what: capital(words(text).slice(renamed.end).join(' ')) }, state);
  if (said.length > SHORT) return null;
  const [amount] = read(text).quantities.filter(({ unit, percent, people, size }) => !unit && !percent && !people && !size);
  if (amount && (amount.money || firstOf(said, PRICED) || said.length <= 2)) return goOn(adIn(text, { ...ad, price: undefined }, 'price'), state);
  if (hasCondition(ad)) { const now = adIn(text, { ...ad }, 'condition'); if (now.condition && now.condition !== ad.condition) return goOn({ ...ad, condition: now.condition }, state); }
  return null;
}

// The notebook -------------------------------------------------------------------
function write(noted: Noted, state: State, asked?: { what: Lacks | null; answered: boolean }): State {
  const what = lacks(noted);
  const base: State = { country: state.country, noted, say: state.say };
  return { ...base, say: what ? { do: 'ask_note', noted, what, again: asked?.what === what && !asked.answered } : { do: 'note', noted, sure: false } };
}
function aboutTheNote(before: State, state: State, text: string, top: { what: Intent; sure: number }, about: About): State | null {
  const noted = before.noted!;
  const asked = before.say.do === 'ask_note' ? before.say.what : null;
  if (!asked && (before.say.do !== 'note' || before.say.sure)) return null;
  if (!asked && only(text, YES)) return { country: state.country, say: { do: 'note', noted, sure: true } };
  if (only(text, NO)) return { country: state.country, say: { do: 'words', key: 'ok' } };
  // Something else to write down, and not a correction of this.
  const another = noteIn(text, about.today);
  if (another && (another.kind !== noted.kind || another.amount)) return write(another, state);
  // "¿Cuál de ellas?", and they press a name.
  const named = !asked && noted.who && words(text).length <= A_FEW + 1 && top.sure < CHANGED && !read(text).quantities.length && !dayIn(text, about.today, 'past');
  const now = correct(noted, text, about.today, named ? 'who' : asked);
  if (now) return write(now, state, { what: asked, answered: true });
  return asked && top.sure < CHANGED ? write(noted, state, { what: asked, answered: false }) : null;
}

// What they are waiting for --------------------------------------------------------
const TELL_ME = ['avisame cuando', 'avisame si', 'me avisas cuando', 'me avisas si', 'avisenme cuando', 'avisenme si', 'quiero que me avises cuando', 'quiero que me avises si', 'notificame cuando', 'notificame si', 'tell me when', 'let me know when', 'let me know if'];
const YES_TELL_ME = ['si', 'sip', 'claro', 'avisame', 'si avisame', 'yes', 'yes tell me'];
const APPEARS = new Set(['haya', 'hay', 'aparezca', 'aparece', 'aparezcan', 'salga', 'salgan', 'sale', 'publiquen', 'pongan', 'suban', 'vendan', 'venden', 'vendan', 'alguien', 'venda', 'publique', 'tengan', 'llegue', 'lleguen', 'encuentres', 'there', 'is', 'someone', 'sells', 'appears']);
const JOBS = ['trabajo', 'trabajos', 'empleo', 'empleos', 'chamba', 'brete', 'vacante', 'vacantes', 'job', 'jobs'];
function wantedIn(text: string): Wanted | null {
  const raw = words(text);
  const found = firstOf(raw.map((word) => plain(word)), TELL_ME);
  const next = found ? plain(raw[found.end] ?? '') : '';
  // "Avisame cuando sean las 5" is a reminder.
  return found && APPEARS.has(next) ? wanted(raw.slice(found.end).filter((word) => !APPEARS.has(plain(word))).join(' ')) : null;
}
function wanted(text: string): Wanted {
  const said = words(text).map((word) => plain(word));
  const job = said.some((word) => JOBS.includes(word));
  const look = inMessage(text);
  const { query: thing, place } = job ? lookedForWork(text) : lookedFor(look.bare, false);
  // The price has a place of its own in what she keeps; "usada" and "que no sea usada" stay with the thing.
  const how = job || !thing ? [] : [...look.groups.filter(({ conditions }) => conditions).map(({ said: state }) => state), ...look.without.map(({ said: not }) => `que no sea ${not}`)];
  const query = [thing, ...how].join(' ');
  const most = read(text).quantities.find(({ money, before, size, unit }) => !size && !unit && (money || ['de', 'hasta', 'maximo', 'por', 'under'].includes(before[0] ?? '')));
  const coin = most ? coinOf(most) : undefined;
  return { query, scope: job ? 'work' : 'mercadito', ...(place ? { place } : {}), ...(most && !job ? { most: String(most.value), ...(coin ? { currency: coin } : {}) } : {}) };
}

/** Work is looked for by what they can do: "soy albañil y busco trabajo en León". */
function lookedForWork(text: string): { query: string; place?: string } {
  const { query, place } = lookedFor(text, false);
  const asides = ['trabajo', 'empleo', 'chamba', 'brete', 'soy', 'trabajar', 'job', 'work', 'vacantes', 'ofertas', 'camaron', 'tengo', 'anos', 'experiencia', 'sin', 'estoy', 'dia', 'medio', 'tiempo', 'desde', 'cambiar', 'jovenes', 'hijo', 'hermano', 'ganar', 'dinero', 'lo', 'sea', 'contratando'];
  const kept = query.split(' ').filter((word) => !asides.includes(plain(word)));
  return { query: kept.length <= 2 ? kept.join(' ') : '', ...(place ? { place } : {}) };
}

/** What the first message already said about a paper: the amount and the money, never a name that may be somebody else's. */
function known(kind: LetterKind, text: string, country: string | undefined): Record<string, string> {
  const amount = ABOUT_MONEY.includes(kind) ? read(text).quantities.find(({ unit, percent, people, size, value }) => !unit && !percent && !people && !size && value >= 20) : undefined;
  if (!amount) return {};
  const coin = COINS[amount.country ?? countryIn(text) ?? country ?? ''];
  const { times, every } = kind === 'debt_deal' ? understand('loan', text, {}, { today: new Date(0) }) : {};
  return { money: String(amount.value), ...(coin ? { currency: coin } : {}), ...(times ? { times } : {}), ...(times && every && every !== 'day' ? { every } : {}) };
}

// A message that they were sent ---------------------------------------------------
const TOLD: ReadonlyArray<readonly [Told, readonly string[]]> = [
  ['code', ['codigo', 'clave', 'contrasena', 'pin', 'tarjeta', 'cedula', 'datos', 'code', 'password']],
  ['money', ['dinero', 'plata', 'pisto', 'pagar', 'pague', 'depositar', 'deposite', 'transferir', 'recarga', 'money', 'pay']],
];
function checked(message: string, state: State): State {
  const [heard] = hear(message);
  return { country: state.country, last: 'scam_check', say: { do: 'scam', checked: check(message), of: message, ...(speaksOfHarm(message) || (heard && heard.sure === 1 && isAlarm(heard.what)) ? { alarm: true as const } : {}) } };
}
/** "¿Te piden dinero, un código o tus datos?" */
function aboutTheMessage(before: State, state: State, text: string, locale: Locale): State | null {
  if (before.say.do !== 'scam') return null;
  const { scam } = writingWords(locale);
  if (plain(text.trim()) === plain(scam.paid)) return { country: state.country, last: 'scam_check', say: { do: 'guide', id: 'scam_check', ...(state.country ? { country: state.country } : {}) } };
  if (before.say.told || before.say.checked.level === 'stop') return null;
  const said = words(text).map((word) => plain(word));
  const pressed = (['money', 'code', 'nothing'] as const).find((one) => plain(text.trim()) === plain(scam.told[one]));
  const told = pressed ?? (said.length > A_FEW + 3 ? undefined : TOLD.find(([, names]) => firstOf(said, names))?.[0] ?? (only(text, NO) ? 'nothing' : undefined));
  return told ? { country: state.country, last: 'scam_check', say: { ...before.say, told } } : null;
}

// Arriving well --------------------------------------------------------------------
const toSay = ({ place, hour, next: soonest, minutes }: Trip, again: 'where' | 'when' | null): Say => {
  const trip = { ...(place ? { place } : {}), ...(minutes ? { minutes } : hour ? { hour, ...(soonest ? { next: soonest } : {}) } : {}) };
  const what = !place ? 'where' : !hour && !minutes ? 'when' : null;
  return what ? { do: 'ask_journey', trip, what, again: again === what } : { do: 'journey', order: { how: 'start', ...trip }, sure: false };
};
/** "Voy para Estelí, llego a las 6": what is missing is asked, and nothing begins without a yes. */
function travel(before: State, state: State, text: string): State | null {
  const said = before.say;
  const with_ = (say: Say): State => ({ country: state.country, say });
  if (said.do === 'journey' && said.order.how === 'start' && !said.sure) {
    if (only(text, YES) || only(text, YES_TELL_THEM)) return with_({ ...said, sure: true });
    if (only(text, NO)) return with_({ do: 'words', key: 'ok' });
  }
  const order = journeyIn(text, said.do === 'journey');
  if (order) return with_(order.how === 'start' ? toSay(order, null) : { do: 'journey', order, sure: true });
  if (said.do === 'ask_journey') {
    if (only(text, NO)) return with_({ do: 'words', key: 'ok' });
    const time = timeIn(text);
    return with_(toSay({ ...said.trip, ...(said.what === 'where' ? { place: placeSaid(text) } : {}), ...time }, said.what));
  }
  // "Mejor a las 7", before saying yes.
  if (said.do === 'journey' && said.order.how === 'start' && !said.sure) { const time = timeIn(text); if (time) return with_(toSay({ place: said.order.place, ...time }, null)); }
  return null;
}
const YES_TELL_THEM = ['si avisales', 'avisales', 'si avisale', 'avisale'];

// Dates ---------------------------------------------------------------------------
/** "Mi licencia se vence el 3 de marzo": said back first, and kept with a yes. */
function runsOut(before: State, state: State, text: string, today: Date, ordered: boolean): State | null {
  const said = before.say;
  const with_ = (say: Say): State => ({ country: state.country, say });
  const offered = said.do === 'expires' && said.order.how === 'says' && !said.sure ? said.order : null;
  if (offered && said.do === 'expires') {
    if (only(text, YES) || only(text, YES_TELL_ME)) return with_({ ...said, sure: true });
    if (only(text, NO)) return with_({ do: 'words', key: 'ok' });
  }
  const order = expiryIn(text, today);
  if (order) return with_(order.how === 'says' && !order.day ? { do: 'ask_expires', about: order, again: false } : { do: 'expires', order, sure: false });
  const waiting = said.do === 'ask_expires' ? said.about : offered ?? (said.do === 'expires' && said.order.how === 'when' ? said.order : null);
  if (!waiting || ordered) return null;
  if (said.do === 'ask_expires' && only(text, NO)) return with_({ do: 'words', key: 'ok' });
  const day = expiryDay(text, today);
  if (day) return with_({ do: 'expires', order: { how: 'says', what: waiting.what, ...(waiting.many ? { many: true } : {}), ...day }, sure: false });
  return said.do === 'ask_expires' && words(text).length <= A_FEW ? with_({ do: 'ask_expires', about: waiting, again: true }) : null;
}
/** By itself, "me fue mal" is the whole of what they say. In "me despidieron y me fue mal" it is not. */
const SHORT_TOLD = 8;

function next(before: State, text: string, about: About): State {
  const order = ordered(text);
  // Before anything else: what is in a message of somebody else's is not theirs, even "tenemos a tu hijo".
  const theirs = order ? null : messageIn(text, before.say.do === 'ask_scam' && !only(text, NO));
  if (theirs !== null && !(before.say.do === 'ask_scam' && named(text, about.locale))) return checked(theirs, before);
  const learned = hear(text);
  const heard = order && !isAlarm(learned[0]!.what) ? [{ what: order, sure: 0.99 }] : learned;
  const top = heard[0];
  const said = countryIn(text, before.waits !== undefined);
  const state: State = { ...before, country: said ?? before.country };
  // A thumb up is a yes to what she asked; alone, there is nothing to understand in it.
  if (!top) return THUMBS.test(text) && before.say.do !== 'words' ? next(before, 'sí', about) : { ...state, say: { do: 'words', key: 'other' } };
  // Danger is never an answer to a question.
  if (top.sure === 1 && isAlarm(top.what)) return begin(top.what, text, state, about);

  delete state.asked;
  const answered = aboutTheMessage(before, state, text, about.locale);
  if (answered) return answered;
  // "Me deportaron, ¿qué hago?" and, after it, "Honduras" or "¿y mis papeles?".
  if (!order && !before.ad && !before.noted && !state.sum?.slot) {
    const told = before.say.do === 'return' ? before.say : null;
    const back = returnIn(text, told, returnWords(about.locale).ask);
    const { home } = homeIn(text, told !== null);
    if (back) {
      const { of, ...asked } = back;
      // Where they were sent back from is not where they are.
      return { country: home ?? of ?? before.country, say: { do: 'return', ...asked } };
    }
    if (told && home && words(text).length <= A_FEW + 1) return { country: home, say: told };
  }
  // "Anota el cumpleaños de Ana el 3 de mayo." On a list it would be forgotten with the rice.
  const birthday = order === 'remind' || order === 'stop' || before.ad || before.noted || state.sum?.slot ? null : birthdayTold(text);
  if (birthday) return remind(birthday, { ...state, reminder: undefined }, about);
  const greet = order || before.ad || before.noted || state.sum?.slot ? null : greetIn(text);
  if (greet) return { country: state.country, say: { do: 'greet', ...greet } };
  if (!order && !before.ad && !before.noted && !state.sum?.slot && papersIn(text)) return { country: state.country, say: { do: 'papers' } };
  // In the middle of an ad too: whoever asks for a picture knows what they want.
  const poster = order || before.noted ? null : posterIn(text);
  if (poster) return { country: state.country, say: { do: 'poster', ...poster } };
  const cuts = order || before.ad || before.noted || state.sum?.slot ? null : cutsIn(text, before.say.do === 'cuts' && before.say.how === 'ask');
  if (cuts) return { country: state.country, say: { do: 'cuts', ...cuts } };
  const batch = order || before.ad || before.noted || state.sum?.slot ? null : batchIn(text) ?? (before.say.do === 'batch' && before.say.how === 'ask' ? batchIn(text, before.say.said) : null);
  if (batch) return { country: state.country, say: { do: 'batch', ...batch } };
  const turn = order || before.ad || before.noted || state.sum?.slot ? null : turnIn(text);
  if (turn) return { country: state.country, say: { do: 'turn', said: text.trim().slice(0, 600), ...turn } };
  if (!order && !before.ad && !before.noted && !state.sum?.slot) {
    // "¿Desde dónde sales?" was the last thing she said, and this is a place.
    const asked = before.say.do === 'bus' && before.say.said.how === 'trip' && !before.say.said.here && !(before.say.said.from && before.say.said.to) && top.sure < CHANGED ? before.say.said : null;
    const bus = busIn(text, asked);
    if (bus) return { country: state.country, say: { do: 'bus', said: bus } };
  }
  if (!order && !before.ad && !before.noted && !state.sum?.slot && planIn(text)) return { country: state.country, say: { do: 'plans' } };
  if (!order && !before.ad && !before.noted && !state.sum?.slot && seeksWithLimits(text)) return begin('search', text, state, about);
  const went = order ? null : wentIn(text, before.asked === true);
  if (went && (before.asked || (words(text).length <= SHORT_TOLD && top.sure < CHANGED))) return { country: state.country, say: { do: 'went', how: went } };
  // "Apunta arroz y jabón en mi lista". A reminder about the list is a reminder.
  const list = order === 'remind' || order === 'stop' || named(text, about.locale) ? null : listIn(text, before.say.do === 'list');
  if (list) return { country: state.country, say: { do: 'list', order: list } };
  if (before.say.do === 'list' && (only(text, NO) || only(text, NOTHING_MORE))) return { country: state.country, say: { do: 'words', key: 'ok' } };
  const { doubt } = before;
  delete state.doubt;
  delete state.ad;
  delete state.noted;
  const sum = !state.sum?.slot ? reckon(text, about.locale) : null;
  if (sum) return { ...before, say: { do: 'math', line: sum } };
  const button = named(text, about.locale) ?? (doubt ? doubt.options[ordinal(text)] : undefined);
  // What they wrote before the buttons has the amounts and the dates. The name on a button ("Me despidieron o renuncié") says nothing of theirs.
  if (button) return begin(button, doubt?.options.includes(button) ? doubt.text : '', state, about);
  if (only(text, OTHER)) return { country: state.country, say: { do: 'words', key: 'other' } };
  const trip = travel(before, state, text);
  // "Avísame cuando llegue mi hija" begins like a reminder; "recuérdame avisar cuando llegue" is one.
  if (trip && order !== 'stop' && order !== 'remember' && (order !== 'remind' || (trip.say.do === 'journey' && trip.say.order.how === 'follow'))) return trip;
  const agenda = order || before.ad || before.noted || state.sum?.slot ? null : agendaIn(text);
  if (agenda) return { country: state.country, say: { do: 'agenda', day: agenda } };
  const today = order || before.ad || before.noted || state.sum?.slot ? null : todayIn(text);
  if (today) return { country: state.country, say: { do: 'today', said: today } };
  const together = order || before.ad || before.noted || state.sum?.slot ? null : togetherIn(text);
  if (together) return { country: state.country, say: { do: 'together', said: together } };
  const paper = order === 'stop' ? null : runsOut(before, state, text, about.today, order !== null);
  if (paper) return paper;
  // "¿Qué ayuda del Gobierno le toca a mi mamá?" and, after it, "¿y para mi hijo?" or "en Honduras".
  if (!before.ad && !before.noted && !state.sum?.slot && !order) {
    const told = before.say.do === 'aid' ? before.say : null;
    const aid = aidIn(text, told, aidWords(about.locale).who);
    if (aid) {
      const { of, ...asked } = aid;
      return { country: said ?? of ?? state.country, say: { do: 'aid', ...asked } };
    }
    if (told && said && words(text).length <= A_FEW + 1) return { country: state.country, say: { ...told, again: undefined } };
    if (told && !told.who && only(text, NO)) return { country: state.country, say: { do: 'words', key: 'ok' } };
    if (told && !told.who && !told.again && top.sure < CHANGED) return { country: state.country, say: { ...told, again: true } };
  }
  // "¿A cuánto está el arroz?" and, after it, "¿y los frijoles?" or "en El Salvador". While she writes an ad or waits for a number, it is about that.
  if (!before.ad && !before.noted && !state.sum?.slot && !order) {
    const where = placeIn(words(text));
    const food = foodAsked(text, where) ?? (before.say.do === 'food' ? foodAsked(`precio ${text}`, where && { from: where.from + 1, end: where.end + 1 }) : null);
    if (food) return { country: state.country, say: { do: 'food', ...food } };
    if (said && before.say.do === 'food' && words(text).length <= A_FEW + 1) return { country: state.country, say: before.say };
    // What a house costs is in the ads themselves: one is sold and another is rented by the month.
    if (thingPriced(text)) return begin(isPlace(inMessage(text)) ? 'search' : 'fair_price', text, state, about);
  }

  if (order !== 'stop' && order !== 'remind') {
    const answered = (before.ad && aboutTheAd(before, state, text, top, about)) || (before.noted && aboutTheNote(before, state, text, top, about));
    if (answered) return answered;
  }
  if (before.say.do === 'search' && before.say.scope !== 'animals' && before.say.scope !== 'services' && about.place === 'web') {
    const pressed = plain(text.trim()) === plain(writingWords(about.locale).watch.yes);
    // "Perfecto", after what she found, is no request.
    if (pressed || only(text, YES_TELL_ME)) return { country: state.country, say: { ...before.say, do: 'watch', scope: before.say.scope, sure: pressed } };
  }
  if (before.say.do === 'watch' && !before.say.sure) {
    if (only(text, YES)) return { country: state.country, say: { ...before.say, sure: true } };
    if (only(text, NO)) return { country: state.country, say: { do: 'words', key: 'ok' } };
  }
  if (before.say.do === 'ask_watch' && top.sure < QUITE) return { country: state.country, say: { do: 'watch', ...wanted(text), sure: false } };
  // "¿Y esta semana?", after the day.
  if (before.say.do === 'book' && before.say.ask === 'sums' && words(text).length <= A_FEW + 1) {
    const next = askedOfBook(`cuanto vendi ${text}`);
    if (next?.ask === 'sums' && next.said) return { country: state.country, say: { do: 'book', ...next } };
  }
  const waited = wantedIn(text);
  if (waited) return { country: state.country, say: waited.query || waited.scope === 'work' ? { do: 'watch', ...waited, sure: false } : { do: 'ask_watch' } };
  // While she waits for a number, a number is the answer: "gasté 300" may be what the materials cost.
  const waiting = state.sum?.slot || state.waits || (state.reminder && state.reminder.asked !== 'sure') || before.say.do === 'ask_remember';
  if (!waiting && order !== 'stop' && order !== 'remind' && !(order === 'remember' && !firstOf(words(text).slice(0, 3).map((word) => plain(word)), WRITE_DOWN))) {
    const noted = noteIn(text, about.today);
    if (noted) return write(noted, state);
    const asked = order ? null : askedOfBook(text);
    if (asked) return { country: state.country, say: { do: 'book', ...asked } };
    if (!order && sells(text, top.what === 'sell' && top.sure >= SURE)) return advertise(text, state);
  }

  if (state.reminder?.asked === 'sure' && before.say.do === 'remind' && !before.say.sure) {
    if (only(text, YES)) return { country: state.country, last: 'remind', say: { ...before.say, sure: true } };
    if (only(text, NO)) return { country: state.country, say: { do: 'words', key: 'ok' } };
    // "Mejor a las 6."
    if (hourIn(text) || dayIn(text, about.today, 'future')) return remind(text, { ...state, reminder: { ...state.reminder } }, about);
  }
  if (state.fact !== undefined && (before.say.do === 'remember' || before.say.do === 'ask_remember')) {
    if (before.say.do === 'remember' && only(text, YES)) return { country: state.country, last: 'remember', say: { ...before.say, sure: true } };
    if (only(text, NO)) return { country: state.country, say: { do: 'words', key: 'ok' } };
    if (before.say.do === 'ask_remember') return begin('remember', text, state, about);
  }
  // Whatever they write is what to remind them of; and a day or an hour is when.
  const whenSaid = state.reminder?.asked === 'title' || dayIn(text, about.today, 'future') !== null || hourIn(text) !== null || soonIn(text) !== null;
  if (state.reminder && state.reminder.asked !== 'sure' && (whenSaid || !(top.sure >= CHANGED && top.what !== 'remind'))) {
    if (only(text, NO)) return { country: state.country, say: { do: 'words', key: 'ok' } };
    return remind(text, state.reminder.asked === 'title' ? { ...state, reminder: { ...state.reminder, title: '' } } : state, about);
  }
  if (state.waits) {
    if (said) return begin(state.waits, text, state, about);
    if (top.sure < CHANGED) return { ...state, say: { do: 'ask_country', id: state.waits, again: true } };
  }
  if (state.sum) {
    const { kind, guide: id, given, slot } = state.sum;
    const now = understand(kind, text, given, { today: about.today, country: state.country, ...(slot ? { slot } : {}) });
    const told = JSON.stringify(now) !== JSON.stringify(given);
    if (slot && only(text, NO) && !told) return { country: state.country, say: { do: 'words', key: 'ok' } };
    const why = slot && !told ? (only(text, UNSURE) ? 'unsure' : slot === 'monthly' && paidByDay(text) ? 'by_day' : undefined) : undefined;
    if (why) return work(kind, id, now, state, about, { slot, answered: false, why });
    // A number answers the question; a new subject said clearly does not. "Me quedan 10 días de vacaciones" is about the same job.
    const other = guideOf(top.what);
    if (!slot && told && other && guide(other).group === guide(id).group) return work(kind, id, now, state, about, { slot: null, answered: true });
    if (slot && missing(kind, now) !== slot) return work(kind, id, now, state, about, { slot, answered: true });
    // "¿En qué país trabajas?" "Gano 9000 al mes." It is for this sum too, although it is not what she asked: she keeps it, and goes on asking.
    if (slot && told && !text.includes('?')) return work(kind, id, now, state, about, { slot, answered: true });
    // Two or three words after a question are more likely an answer that she did not read than another subject.
    const change = told ? CHANGED : slot && listen(text).length <= A_FEW ? QUITE : SURE;
    if (!(top.sure >= change && top.what !== id)) {
      if (slot) return work(kind, id, now, state, about, { slot, answered: false });
      if (told) return work(kind, id, now, state, about, { slot: null, answered: true });
    }
  }
  // Only where they are: the same thing again, for that country.
  if (said && before.last && listen(text).length <= 4 && (guideOf(before.last) || before.say.do === 'danger') && !before.sum) return begin(before.last, '', state, about);

  if (top.sure >= SURE || (top.sure >= CLEAR_FROM && top.sure >= CLEAR * (heard[1]?.sure ?? 0))) return begin(top.what, text, state, about);
  // When it may be about somebody's health, better to say what she cannot do and who can.
  if (heard.some(({ what, sure }) => what === 'health' && sure >= MAYBE / 2) && heard[0]!.sure < SURE) return begin('health', text, state, about);
  const options = heard.filter(({ sure }, i) => sure >= FAINT && i < 3).map(({ what }) => what).filter((what) => guideOf(what) || paperOf(what) || what === 'search');
  if (top.sure >= MAYBE && options.length) return { country: state.country, doubt: { text, options }, say: { do: 'choose', options } };
  return { country: state.country, doubt: { text, options: AT_A_LOSS }, say: { do: 'lost' } };
}

/** What people ask most, to choose from when she did not understand. */
export const AT_A_LOSS: readonly Intent[] = ['owed_to_me', 'leaving_job', 'pricing', 'papers_id'];

/** How many of the last messages are gone over: enough to finish any sum. */
export const REMEMBERED = 14;

/** What to say to the last of these messages. */
export function talk(messages: readonly string[], about: About): Say & { talkingOf?: Intent; country?: string } {
  let state: State = { country: about.country, ...(about.went === undefined ? {} : { asked: true }), say: { do: 'words', key: 'hello' } };
  for (const message of messages.slice(-REMEMBERED)) if (message.trim()) state = next(state, message, about);
  return { ...state.say, ...(state.last ? { talkingOf: state.last } : {}), ...(state.country ? { country: state.country } : {}) } as Say & { talkingOf?: Intent; country?: string };
}
