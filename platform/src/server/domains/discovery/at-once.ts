import 'server-only';
import type { MessageKey, Translator } from '@/i18n';
import type { Locale } from '@/i18n/config';
import { writingWords } from '@/i18n/writing';
import type { Executor } from '@/server/db/client';
import { EMERGENCY } from '@/server/domains/roxi/guides/facts';
import { placeCode } from '@/server/domains/roxi/service';
import { talkWithCare } from '@/server/domains/roxi/writing/care';
import { glance } from '@/server/domains/roxi/writing/glance';
import { guideLink, reply, type Reply } from '@/server/domains/roxi/writing/reply';
import type { About, Say } from '@/server/domains/roxi/writing/talk';
import { isClosed } from '@/config/app-store';
import { mainOf, understand, wantedIn } from '@/server/search/understand';
import { hear } from '@/server/domains/roxi/writing/hear';
import { doorOf, doorWithin, type Door } from '@/ui/plaza/ask';
import { HOUSES, houseOf } from '@/ui/plaza/houses';
import type { Answer } from '@/ui/ciudad/answer';
import { lookEverywhere, newest, type Everywhere } from './everywhere';

/**
 * The one box of the home page, answered where it is (docs/LOOK.md, "The box"). It joins what was already here and used to be
 * behind a page each: what Roxi knows exactly (writing/glance.ts), what people have published in every district
 * (everywhere.ts), and the page that is for what they wrote (ui/plaza/ask.ts). Nothing in it is new knowledge, and no machine
 * of anybody else's is asked.
 *
 * Nothing that they write is kept: it comes in the body, which no log writes down, and is forgotten.
 */
export type AskedAtOnce = { said: string; t: Translator; locale: Locale; /** The member who asks, for what only members may see. */ viewerId: string | null; place: { code: string; name: string } | null; /** By their clock or their place, for prices and emergency numbers. */ country?: string; /** False from Google Play's app, where Roxi's pages do not exist. */ talk: boolean; now: Date; timeZone: string };

/** Longer than this, it is told to somebody, and not a thing to look for. */
const WORDS_OF_A_SEARCH = 5;
/** As short as the name of a thing that this list of names does not have: "pastel de tres leches". */
const WORDS_OF_A_NAME = 4;
/** How sure she has to be of a guide for whoever wrote only the name of a thing, or of a page. */
const SURE_OF_A_GUIDE = 0.7;
const LINES = 4;

/** The countries whose clock is only theirs. Whoever asks the price of rice means the one of their own market. */
const CLOCKS: Readonly<Record<string, string>> = { 'America/Managua': 'ni', 'America/Guatemala': 'gt', 'America/El_Salvador': 'sv', 'America/Tegucigalpa': 'hn', 'America/Costa_Rica': 'cr', 'America/Panama': 'pa', 'America/Belize': 'bz' };
/** The country of the place that they chose, or the one of their telephone's clock; none when neither says it. */
export function countryOf(place: string | null, timeZone: string): string | undefined {
  const chosen = place?.split('.')[1];
  return chosen && chosen in EMERGENCY ? chosen : CLOCKS[timeZone];
}

const asSaid = ({ lines, tone, rows, small, phones, everywhere, links, chips }: Reply): Answer['says'] => ({
  lines: lines.slice(0, LINES), links: links.map(({ label, href }) => ({ label, href })), chips,
  ...(tone ? { tone } : {}), ...(rows?.length ? { rows: rows.map(({ label, amount }) => ({ label, amount })) } : {}), ...(small ? { small } : {}), ...(phones?.length ? { phones } : {}), ...(everywhere?.length ? { everywhere } : {}),
});

/** Which part of what they asked had to be given up, in the words that Roxi uses for it. */
function noteOf({ step, respelled, elsewhere }: Everywhere, said: string, locale: Locale, place: string | null): string | undefined {
  const { search } = writingWords(locale);
  const where = elsewhere ? null : place;
  const parts = [
    ...(elsewhere ? [`${search.none(said, place)} ${search.elsewhere}`] : []),
    ...respelled.map(({ from, to }) => search.respelled(from, to)),
    ...(step === 'any_price' ? [search.anyPrice(where)] : step === 'closest' ? [search.closest(where)] : []),
  ];
  return parts.length ? parts.join(' ') : undefined;
}

/** Said so, they ask, and want to be answered. Matches "cómo saco la cédula" and "¿y mañana?"; rejects "comoda" and "moto". Tester: https://regex101.com/?flavor=javascript&flags=iu&regex=%5E%5B%5Cs%C2%BF%5D%2A%28%3F%3Aqu%5B%C3%A9e%5D%7Cc%5B%C3%B3o%5Dmo%7Ccu%5B%C3%A1a%5Dnt%5Bao%5Ds%3F%7Ccu%5B%C3%A1a%5Dndo%7Cd%5B%C3%B3o%5Dnde%7Cqui%5B%C3%A9e%5Dn%28%3F%3Aes%29%3F%7Ccu%5B%C3%A1a%5Dl%28%3F%3Aes%29%3F%7Cpuedo%7Cpuedes%7Cpodes%7Cwhat%7Chow%7Cwhen%7Cwhere%7Cwho%7Cwhich%7Cwhy%7Ccan%7Cdo%7Cis%29%28%3F%21%5Cp%7BL%7D%29%7C%5C%3F */
const QUESTION = /^[\s¿]*(?:qu[ée]|c[óo]mo|cu[áa]nt[ao]s?|cu[áa]ndo|d[óo]nde|qui[ée]n(?:es)?|cu[áa]l(?:es)?|puedo|puedes|podes|what|how|when|where|who|which|why|can|do|is)(?!\p{L})|\?/iu;
/** Something that they tell of themselves, which nobody has for sale. Matches "me caí de la moto"; rejects "mesa". Tester: https://regex101.com/?flavor=javascript&flags=iu&regex=%5E%28%3F%3Ame%7Cmi%7Cmis%7Cse%7Cnos%7Cestoy%7Ctengo%7Csoy%7Csomos%7Cno%7Cya%7Cyo%7Cva%20a%7Ci%7Ci%27m%7Cmy%7Cwe%29%28%3F%21%5Cp%7BL%7D%29 */
const TOLD = /^(?:me|mi|mis|se|nos|estoy|tengo|soy|somos|no|ya|yo|va a|i|i'm|my|we)(?!\p{L})/iu;
/** What something costs is asked. "Celular usado barato" looks for one. Matches "precio del gas"; rejects "preciosa". Tester: https://regex101.com/?flavor=javascript&flags=iu&regex=%28%3F%3C%21%5Cp%7BL%7D%29%28%3F%3Acu%5B%C3%A1a%5Dnto%7Cc%5B%C3%B3o%5Dmo%7Cprecios%3F%7Cvalen%3F%7Ccuestan%3F%7Chow%20much%7Cprices%3F%7Ccosts%3F%7Cworth%29%28%3F%21%5Cp%7BL%7D%29 */
const PRICE_ASKED = /(?<!\p{L})(?:cu[áa]nto|c[óo]mo|precios?|valen?|cuestan?|how much|prices?|costs?|worth)(?!\p{L})/iu;

/** What to look for in what people have published. */
type Wish = {
  words: string;
  /** Only this, and nothing that is merely like it: it stands beside an answer, and a question is not put right as if it were the name of a thing. */
  exactly: boolean;
  /** It is a thing, so it can be said that nobody has it, and asked for. */
  thing: boolean;
};

/**
 * Roxi has already told the thing from the words around it ("¿dónde venden gas?" is gas), and that is what is looked for. Of
 * what she only answers, nothing is: whoever asks what time it is has no use for a job with that word in it.
 */
function wishOf(say: Say | null, said: string): Wish | null {
  const words = wantedIn(said);
  const { groups } = understand(words);
  const named = groups.length > 0 && groups.every(({ thing }) => thing);
  const question = QUESTION.test(said) || TOLD.test(said);
  const few = said.split(' ').length <= WORDS_OF_A_SEARCH;
  const itself: Wish = { words, exactly: question, thing: named || (!question && words.split(' ').length <= WORDS_OF_A_NAME) };
  switch (say?.do) {
    case 'search': return say.query && say.scope !== 'services' ? { words: say.query, exactly: false, thing: true } : null;
    case 'price': return PRICE_ASKED.test(said) ? { words: say.query, exactly: true, thing: false } : { words, exactly: false, thing: true };
    case 'food': return say.foods.length === 1 && few ? { words: mainOf(understand(words))?.said ?? words, exactly: true, thing: false } : null;
    // Near something that she explains or makes with them: only what is just that stands beside it.
    case 'guide': case 'return': case 'plans': case 'papers': case 'poster': case 'cuts': case 'batch': case 'greet': return few && words ? { words, exactly: true, thing: named && !question } : null;
    // "Bicicleta" sounds to her like a question to a seller, and "tanque" like thanks. Whoever writes only the name of a thing looks for it.
    case 'words': return few && !question && (named || TO_A_SELLER.has(say.key)) ? itself : null;
    case 'lost': case 'choose': case undefined: return few && words ? itself : null;
    default: return null;
  }
}
/** What she hears when somebody takes her for the owner of something. */
const TO_A_SELLER: ReadonlySet<Extract<Say, { do: 'words' }>['key']> = new Set(['asks_seller', 'no_shop', 'other'] as const);

/** With the name that it goes by. */
const asDoor = ({ href, house, trade, tool, name }: Door, t: Translator): Answer['door'] => ({ ...(house ? { house } : {}), href, label: t((name ?? (trade ? `services.category.${trade}` : tool ? `plaza.everyday.${tool}` : href === '/bus' ? 'plaza.everyday.bus' : houseOf(house)!.name)) as MessageKey) });
/** The part of Yavaya that an address is of. */
const houseAt = (href: string) => HOUSES.find((house) => href === house.href || href.startsWith(`${house.href}/`) || href.startsWith(`${house.href}?`));
/** Where she would go on: work, the animals, whoever repairs. A thing for sale needs no page of its own, because it is shown here. */
function doorOfHers(say: Say | null, says: Reply | null): Door | null {
  if (say?.do === 'search') return { work: { href: '/work', house: 'work' }, animals: { href: '/animals', house: 'animals' }, services: { href: '/services', house: 'services' }, mercadito: null }[say.scope] as Door | null;
  // "¿Qué bus tomo?", without saying where to: that is asked on the page that finds it.
  if (say?.do === 'bus' && !says?.lines.length) return { href: '/bus', house: 'movilidad' };
  const on = says?.guide ? says.links.find(({ href }) => houseAt(href)) : undefined;
  return on ? { href: on.href, house: houseAt(on.href)!.key } : null;
}

export async function answerAtOnce(executor: Executor, asked: AskedAtOnce): Promise<Answer> {
  const { t, locale, talk, now, timeZone, viewerId } = asked;
  const said = asked.said.replace(/\s+/g, ' ').trim();
  const few = said.split(' ').length <= WORDS_OF_A_SEARCH;
  const country = asked.country;
  const about: About = { locale, today: new Date(`${now.toLocaleDateString('en-CA', { timeZone })}T00:00:00Z`), place: 'web', ...(country ? { country } : {}) };
  const who = { locale, place: 'web' as const, now, timeZone };
  const heard = await glance(executor, said, about, who);
  // The telephones to call are for everybody, also where she is not: there, without the way to her pages.
  if (heard.is === 'said' && heard.say?.do === 'danger') return { urgent: true, says: asSaid(talk ? heard.reply : { ...heard.reply, links: heard.reply.links.filter(({ href }) => !isClosed(href)), chips: [] }), found: [] };
  const hers = talk ? heard : null;
  const say = hers?.say ?? null;

  const wish = hers && hers.is !== 'nothing' && !say ? null : wishOf(say, said);
  // The place that they say is nearer to what they want than the one they chose at the top of the page.
  const named = say && (say.do === 'search' || say.do === 'price') && say.place ? await placeCode(executor, say.place, locale) : null;
  const place = named ?? asked.place;
  const known = doorOf(said);
  // Whoever writes only "lavadora" may want one: the door to who repairs it is for whoever says that it broke.
  const door = (known && (talk || !known.tool || !isClosed(known.href)) ? known : null) ?? (say?.do === 'guide' && wish?.thing ? null : doorOfHers(say, hers?.is === 'said' ? hers.reply : null));
  const looking = { t, locale, viewerId, ...(place ? { placeCode: place.code } : {}) };
  const [exact, price] = await Promise.all([
    wish ? lookEverywhere(executor, { ...looking, query: wish.words, exactly: wish.exactly || known !== null, ...(say?.do === 'search' && (say.scope === 'work' || say.scope === 'animals') ? { only: say.scope } : {}) }) : null,
    talk && few && wish?.thing ? priceOf(executor, wish.words, about, who) : null,
  ]);
  // "Busco trabajo", and no more: the newest that there is. Offers are few, so they are shown too when none is for just that.
  const jobs = say?.do === 'search' && say.scope === 'work' && !exact?.found.length ? await newest(executor, 'work', looking) : null;
  const everywhere = jobs ?? exact;
  const answer: Answer = { found: [] };
  if (everywhere?.found.length) {
    answer.found = everywhere.found.map(({ house, things, more, see }) => ({ house, name: t(houseOf(house)!.name), things, ...(more ? { see } : {}) }));
    const { search } = writingWords(locale);
    const note = jobs && wish ? `${search.none(wish.words, jobs.elsewhere ? null : place?.name ?? null)} ${search.foundAll(jobs.elsewhere ? null : place?.name ?? null)}` : noteOf(everywhere, wish?.words ?? mainOf(understand(said))?.said ?? said, locale, place?.name ?? null);
    if (note) answer.note = note;
  }
  // What is already here needs no door to it.
  if (door && !(answer.found.length === 1 && answer.found[0]!.house === door.house && answer.found[0]!.see)) answer.door = asDoor(door, t);

  if (price) answer.says = asSaid(price);
  else if (hers?.is === 'said') {
    // A guide is a page to read: here it is only its name, and not even that beside the very thing that they wrote, or when one word only reminded her of it.
    if (say?.do === 'guide' && hers.reply.guide) { if (!(wish?.thing && answer.found.length) && !((wish?.thing || known) && (hear(said, 1)[0]?.sure ?? 0) < SURE_OF_A_GUIDE)) answer.guide = { label: hers.reply.guide.title, href: guideLink(say.id, locale, country).href }; }
    // What only sounded like something, in a word or two, is not talked about; nor is a price nobody asked for.
    else if (hers.reply.lines.length && !(wish && say?.do === 'words') && !(say?.do === 'price' && wish?.thing)) answer.says = asSaid(hers.reply);
  } else if (hers?.is === 'hers') answer.hers = true;

  if (answer.found.length || answer.door || answer.says || answer.hers) return answer;
  if (wish?.thing) return { ...answer, none: writingWords(locale).search.none(wish.words, place?.name ?? null), wanted: wish.words };
  if (answer.guide) return answer;
  // Nobody here understood it whole. Something in it may have a page; if not, she says so, and offers what is nearest, as on her own page.
  const within = doorWithin(said);
  if (within && (talk || !within.tool || !isClosed(within.href))) return { ...answer, door: asDoor(within, t) };
  if (talk) return { ...answer, says: asSaid(await reply(executor, say && (say.do === 'choose' || say.do === 'lost') ? say : { do: 'lost' }, who)) };
  return { ...answer, none: writingWords(locale).search.none('', place?.name ?? null) };
}

/** "Arroz", by itself, is what it costs as much as where to buy it: the price of their country's own office, when it has one. */
async function priceOf(executor: Executor, thing: string, about: About, who: Parameters<typeof reply>[2]): Promise<Reply | null> {
  if (!about.country) return null;
  const say = talkWithCare([about.locale === 'es' ? `cuánto cuesta ${thing}` : `how much is ${thing}`], about);
  if (say.do !== 'food' || say.basket) return null;
  const priced = await reply(executor, { ...say, country: about.country }, who);
  return priced.small ? { ...priced, chips: [] } : null;
}
