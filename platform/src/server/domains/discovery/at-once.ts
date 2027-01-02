import 'server-only';
import type { MessageKey, Translator } from '@/i18n';
import type { Locale } from '@/i18n/config';
import { detailWords } from '@/i18n/details';
import { writingWords } from '@/i18n/writing';
import type { Executor } from '@/server/db/client';
import { townsByName, type Town } from '@/server/domains/geography/by-name';
import { haversineKm } from '@/server/domains/geography/service';
import { EMERGENCY } from '@/server/domains/roxi/guides/facts';
import { placeCode } from '@/server/domains/roxi/service';
import { talkWithCare } from '@/server/domains/roxi/writing/care';
import { glance } from '@/server/domains/roxi/writing/glance';
import { guideLink, reply, type Reply } from '@/server/domains/roxi/writing/reply';
import { usedIn } from '@/server/domains/roxi/writing/reply-known';
import type { About, Say } from '@/server/domains/roxi/writing/talk';
import { isClosed } from '@/config/app-store';
import { mainOf, understand, wantedIn } from '@/server/search/understand';
import { hear } from '@/server/domains/roxi/writing/hear';
import { doorOf, doorWithin, helpOf, type Door } from '@/ui/plaza/ask';
import { HOUSES, houseOf } from '@/ui/plaza/houses';
import type { Answer } from '@/ui/ciudad/answer';
import { formatPrice, intlLocale } from '@/ui/mercadito/format';
import { detailsIn, hasDetails, type Details } from './details';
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
/** What she hears in a whole sentence may be only its subject. In these, the sentence without its details says it better. */
const MAY_BE_MORE: ReadonlySet<Say['do']> = new Set<Say['do']>(['search', 'choose', 'lost', 'words', 'bus', 'guide', 'price']);
const NOT_HEARD: ReadonlySet<Say['do']> = new Set<Say['do']>(['choose', 'lost']);
/** A way from one town to another. Matches "cómo llego", "el pasaje" and "quién me lleva"; rejects "busco". Tester: https://regex101.com/?flavor=javascript&flags=iu&regex=%28%3F%3C%21%5Cp%7BL%7D%29%28%3F%3Abus%28%3F%3Aes%29%3F%7Crutas%3F%7Cexpresos%3F%7Cinterlocal%28%3F%3Aes%29%3F%7Cpasajes%3F%7Chorarios%3F%7Cllego%7Cllegar%7Clleva%7Cllevan%7Clleven%7Cir%7Cvoy%7Cvamos%7Cviajar%7Cviajo%7Cviaje%7Craid%7Cavent%5B%C3%B3o%5Dn%7Cjal%5B%C3%B3o%5Dn%7Cget%7Cgo%7Cgoing%7Ctravel%7Cride%7Ctrip%7Cfare%7Ctimetable%29%28%3F%21%5Cp%7BL%7D%29 */
const ON_THE_WAY = /(?<!\p{L})(?:bus(?:es)?|rutas?|expresos?|interlocal(?:es)?|pasajes?|horarios?|llego|llegar|lleva|llevan|lleven|ir|voy|vamos|viajar|viajo|viaje|raid|avent[óo]n|jal[óo]n|get|go|going|travel|ride|trip|fare|timetable)(?!\p{L})/iu;
/** Asked about the bus itself. Matches "a qué hora sale el bus"; rejects "busco". Tester: https://regex101.com/?flavor=javascript&flags=iu&regex=%28%3F%3C%21%5Cp%7BL%7D%29%28%3F%3Abus%28%3F%3Aes%29%3F%7Cexpresos%3F%7Cinterlocal%28%3F%3Aes%29%3F%7Cpasajes%3F%7Cfare%29%28%3F%21%5Cp%7BL%7D%29 */
const BY_BUS = /(?<!\p{L})(?:bus(?:es)?|expresos?|interlocal(?:es)?|pasajes?|fare)(?!\p{L})/iu;
/** Whose day it is. Matches "cumpleaños" and "birthday"; rejects "cumplir". Tester: https://regex101.com/?flavor=javascript&flags=iu&regex=cumplea%C3%B1os%7Ccumple%28%3F%3A%20a%C3%B1os%29%3F%28%3F%21%5Cp%7BL%7D%29%7Cbirthday */
const BIRTHDAY = /cumplea[ñn]os|cumple(?: a[ñn]os)?(?!\p{L})|birthday/iu;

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

/**
 * A sum of hers has no lines: on her page it has a drawing of its own. Here it is its result, its parts and where it comes from.
 * Until 1 January 2027 nobody looked for it, so whoever told her everything in one sentence was told "I did not understand you".
 */
function sumSaid({ sum, links }: Reply): Pick<Answer, 'says' | 'understood'> {
  const { headline, details, lines, bars, estimate } = sum!.answer;
  const ended = (part: string) => (part.endsWith('.') ? part : `${part}.`);
  // Of one payment, until when they have to pay it is as much the answer as how much it is.
  const due = lines.length === 1 ? lines[0]!.due : undefined;
  const rows = [...(bars ?? []), ...lines.map(({ label, amount, share }) => ({ label, amount, share, gold: true }))];
  const from = [...lines.flatMap((line) => [line.due === due ? '' : line.due, ...line.notes, line.law]), estimate].filter((part): part is string => Boolean(part)).map(ended);
  return {
    understood: sum!.used,
    // A single part is the whole, which the first line says already.
    says: { lines: [headline, ...(due ? [ended(due)] : []), ...details].slice(0, LINES), ...(rows.length > 1 ? { rows: rows.map(({ label, amount, share, gold }) => ({ label, amount, share, ...(gold ? { gold } : {}) })) } : {}), ...(from.length ? { small: [...new Set(from)].join(' ') } : {}), links: links.map(({ label, href }) => ({ label, href })), chips: [] },
  };
}

const KM = new Intl.NumberFormat('es', { maximumFractionDigits: 0 });
/** From one town to the other as the crow flies, which is what is known of every one of them. */
function between(a: Town | undefined, b: Town | undefined): string | null {
  if (!a?.at || !b?.at) return null;
  const km = Math.round(haversineKm(...a.at, ...b.at));
  return km > 0 ? KM.format(km) : null;
}
const dayName = (date: string, locale: Locale): string => new Intl.DateTimeFormat(intlLocale(locale), { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`)).replace(',', '');
/** "Para mi hijo" is "para tu hijo" for whoever says it back. Matches the "mi" of "para mi hijo"; rejects "mil". Tester: https://regex101.com/?flavor=javascript&flags=i&regex=%5Cb%28mis%3F%7Cmy%29%5Cb */
const MINE = /\b(mis?|my)\b/i;
const capital = (text: string): string => text.charAt(0).toLocaleUpperCase('es') + text.slice(1);
const small = (text: string): string => text.charAt(0).toLocaleLowerCase('es') + text.slice(1);

/** "Hasta C$5,000". A coin that they did not name is not named here either. */
function moneyOf({ most, least, coin }: Details, locale: Locale): string {
  const words = detailWords(locale);
  const money = (value: number): string => (coin && coin !== '$' ? formatPrice(Math.round(value * 100), coin, locale) : `${coin ?? ''}${new Intl.NumberFormat(intlLocale(locale), { maximumFractionDigits: 2 }).format(value)}`);
  return most !== undefined && least !== undefined ? words.between(money(least), money(most)) : most !== undefined ? words.most(money(most)) : least !== undefined ? words.least(money(least)) : '';
}
/** What she understood, said back in a few words each. `thing`: what it is about, when it is not plain from the rest. */
function saidBack(details: Details, thing: string, { locale, today }: { locale: Locale; today: string }): string[] {
  const words = detailWords(locale);
  const { at, home, from, to, daily, days, hours, when, delivery, whom } = details;
  const away = when ? Math.round((Date.parse(when.date) - Date.parse(today)) / 86_400_000) : 0;
  return [
    capital(thing), at?.name ?? '', home ? words.lives(home.name) : '', from ? words.from(from.name) : '', to ? words.to(to.name) : '',
    daily ? words.daily : '', days ? capital(days) : '', hours ? capital(hours) : '',
    moneyOf(details, locale),
    delivery ? words.delivery : '', whom ? capital(whom.replace(MINE, (mine) => (mine.toLowerCase() === 'my' ? 'your' : mine.toLowerCase() === 'mis' ? 'tus' : 'tu'))) : '',
    !when ? '' : when.by ? words.by(dayName(when.date, locale)) : away === 0 ? words.today : away === 1 ? words.tomorrow : words.on(dayName(when.date, locale)),
  ].filter(Boolean);
}

/** Which part of what they asked had to be given up, in the words that Roxi uses for it. */
function noteOf({ step, respelled, elsewhere }: Everywhere, said: string, locale: Locale, place: string | null): string | undefined {
  const { search } = writingWords(locale);
  const where = elsewhere ? null : place;
  const parts = [
    // What only looks like it is not "that, somewhere else".
    ...(elsewhere && step !== 'closest' ? [`${search.none(said, place)} ${search.elsewhere}`] : []),
    ...respelled.map(({ from, to }) => search.respelled(from, to)),
    ...(step === 'any_price' ? [search.anyPrice(where)] : step === 'closest' ? [search.closest(place)] : []),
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
/** The same page, looking where they said. */
const IN_A_PLACE: ReadonlySet<string> = new Set(['/work', '/hogar', '/aprender', '/salud']);
const at = (door: Door, town: Town | undefined): Door => (town && IN_A_PLACE.has(door.href.split('?')[0]!) ? { ...door, href: `${door.href}${door.href.includes('?') ? '&' : '?'}place=${encodeURIComponent(town.code)}` } : door);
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
  const { t, locale, talk, now, timeZone, viewerId, country } = asked;
  const whole = asked.said.replace(/\s+/g, ' ').trim();
  const today = now.toLocaleDateString('en-CA', { timeZone });
  const about: About = { locale, today: new Date(`${today}T00:00:00Z`), place: 'web', ...(country ? { country } : {}) };
  const who = { locale, place: 'web' as const, now, timeZone };
  const first = await glance(executor, whole, about, who);
  // The telephones to call are for everybody, also where she is not: there, without the way to her pages.
  if (first.is === 'said' && first.say?.do === 'danger') return { urgent: true, says: asSaid(talk ? first.reply : { ...first.reply, links: first.reply.links.filter(({ href }) => !isClosed(href)), chips: [] }), found: [] };

  // The place, the money, the day: taken out, and what is left is the thing itself, in their words.
  const towns = await townsByName(executor, locale);
  const where = { today: about.today, ...(country ? { country } : {}) };
  const details = detailsIn(whole, towns, where);
  const told = hasDetails(details);
  const way = wayIn(details, whole);
  if (way) return onTheWay(way, details, { t, locale, today });
  const more = told && details.bare && details.bare !== whole && (!first.say || MAY_BE_MORE.has(first.say.do)) ? await glance(executor, details.bare, about, who) : null;
  // A guide that she is sure of is kept: what is left of the sentence may say less than all of it. But "laptop usada hasta 300 dólares" is a laptop, and only its details sounded like sending money.
  const isThing = details.bare.split(' ').length <= WORDS_OF_A_SEARCH && mainOf(understand(wantedIn(details.bare)))?.thing === true;
  const sureOfIt = first.say?.do === 'guide' && more?.say?.do !== 'guide' && !isThing && (hear(whole, 1)[0]?.sure ?? 0) >= SURE_OF_A_GUIDE;
  const better = more?.say && !(NOT_HEARD.has(more.say.do) && first.say && !NOT_HEARD.has(first.say.do) && !isThing) && !sureOfIt ? more : null;
  const heard = better ?? first;
  const said = better ? details.bare : whole;
  const few = said.split(' ').length <= WORDS_OF_A_SEARCH;
  const hers = talk ? heard : null;
  const say = hers?.say ?? null;

  const heardWish = hers && hers.is !== 'nothing' && !say ? null : wishOf(say, said);
  // What she heard as the thing may still carry its details: "refri usada que no pase de 5 mil".
  const asks = heardWish && told ? { ...heardWish, words: wantedIn(detailsIn(heardWish.words, towns, where).bare) || heardWish.words } : heardWish;
  const wish = asks && told ? { ...asks, words: [asks.words, limitOf(details)].filter(Boolean).join(' ') } : asks;
  // The place that they say is nearer to what they want than the one they chose at the top of the page.
  const named = details.at ?? details.home ?? (say && (say.do === 'search' || say.do === 'price') && say.place ? await placeCode(executor, say.place, locale) : null);
  const place = named ?? asked.place;
  // Somebody is wanted for what they do: "ocupo un fontanero en Masaya hoy", "alguien que me limpie la casa".
  const help = helpOf(whole) ?? (told ? doorOf(details.bare)?.trade ?? null : null);
  const known = doorOf(said);
  // Whoever writes only "lavadora" may want one: the door to who repairs it is for whoever says that it broke.
  const own = doorOfHers(say, hers?.is === 'said' ? hers.reply : null);
  // The page of lost animals is nearer to a lost dog than the one of all the animals.
  const nearer = own !== null && own.house === known?.house && own.href.startsWith(`${known!.href}/`);
  const door = (known && !nearer && (talk || !known.tool || !isClosed(known.href)) ? known : null) ?? (say?.do === 'guide' && wish?.thing && !nearer ? null : own);
  const looking = { t, locale, viewerId, ...(place ? { placeCode: place.code } : {}) };
  const [exact, price] = await Promise.all([
    wish && !help ? lookEverywhere(executor, { ...looking, query: wish.words, exactly: wish.exactly || known !== null, ...(say?.do === 'search' && (say.scope === 'work' || say.scope === 'animals') ? { only: say.scope } : {}) }) : null,
    talk && few && !told && wish?.thing ? priceOf(executor, wish.words, about, who) : null,
  ]);
  // "Busco trabajo", and no more: the newest that there is. Offers are few, so they are shown too when none is for just that.
  const jobs = say?.do === 'search' && say.scope === 'work' && !exact?.found.length ? await newest(executor, 'work', looking) : null;
  const everywhere = jobs ?? exact;
  const answer: Answer = { found: [] };
  const words = detailWords(locale);
  const thing = asks?.words ?? (say?.do === 'search' && say.scope === 'work' ? t(houseOf('work')!.name) : '');
  if (told && (help || asks || say?.do === 'search')) answer.understood = saidBack(details, help || !better ? wantedIn(details.bare) : thing, { locale, today });
  if (everywhere?.found.length) {
    answer.found = everywhere.found.map(({ house, things, more: others, see }) => ({ house, name: t(houseOf(house)!.name), things, ...(others ? { see } : {}) }));
    const { search } = writingWords(locale);
    const note = jobs && asks ? `${search.none(asks.words, jobs.elsewhere ? null : place?.name ?? null)} ${search.foundAll(jobs.elsewhere ? null : place?.name ?? null)}` : noteOf(everywhere, asks?.words ?? mainOf(understand(said))?.said ?? said, locale, place?.name ?? null);
    if (note) answer.note = note;
    if (details.delivery) answer.facts = { rows: [{ label: words.deliveryPrice }], small: words.asksDelivery };
  }
  // They go home every night: what decides is the way back, and nobody has said when the last bus leaves.
  const km = say?.do === 'search' && say.scope === 'work' ? between(details.at, details.home) : null;
  if (km) answer.facts = { rows: [{ label: words.way(details.at!.name, details.home!.name), amount: words.km(km) }, { label: words.lastBus }], small: words.work };

  // Somebody who does it: asking for it, with what they said already put in the form.
  if (help) return { ...answer, door: { house: 'services', label: writingWords(locale).search.openServices, href: `/services/new?cat=${help}${details.when?.date === today ? '&urgent=1' : ''}` } };
  // What is already here needs no door to it.
  if (door && !(answer.found.length === 1 && answer.found[0]!.house === door.house && answer.found[0]!.see)) answer.door = asDoor(at(door, details.at), t);

  if (price) answer.says = asSaid(price);
  else if (hers?.is === 'said') {
    if (hers.reply.sum) Object.assign(answer, sumSaid(hers.reply));
    // A guide is a page to read: here it is only its name, and not even that beside the very thing that they wrote, or when one word only reminded her of it.
    else if (say?.do === 'guide' && hers.reply.guide) { if (!(wish?.thing && answer.found.length) && !((wish?.thing || known) && (hear(said, 1)[0]?.sure ?? 0) < SURE_OF_A_GUIDE)) answer.guide = { label: hers.reply.guide.title, href: guideLink(say.id, locale, country).href }; }
    // What only sounded like something, in a word or two, is not talked about; nor is a price nobody asked for.
    else if (hers.reply.lines.length && !(wish && say?.do === 'words') && !(say?.do === 'price' && wish?.thing)) answer.says = asSaid(hers.reply);
  } else if (hers?.is === 'hers') {
    // One detail is missing for a sum: it is asked here, and the answer goes on in the same sentence.
    if (say?.do === 'ask') Object.assign(answer, await asksFor(executor, say, who));
    else answer.hers = true;
  }

  const theirs = birthdayOf(whole, details, { t, locale, today, talk });
  // What was understood is in the line itself.
  if (theirs && (!say || NOT_HEARD.has(say.do) || say.do === 'guide')) return { ...answer, understood: undefined, ...theirs };
  if (answer.found.length || answer.door || answer.says || answer.hers) return answer;
  if (wish?.thing) return { ...answer, none: writingWords(locale).search.none([asks!.words, small(moneyOf(details, locale))].filter(Boolean).join(', '), place?.name ?? null), wanted: asks!.words };
  if (answer.guide) return answer;
  // Nobody here understood it whole. Something in it may have a page; if not, she says so, and offers what is nearest, as on her own page.
  const within = doorWithin(said);
  if (within && (talk || !within.tool || !isClosed(within.href))) return { ...answer, door: asDoor(within, t) };
  if (talk) return { ...answer, says: asSaid(await reply(executor, say && (say.do === 'choose' || say.do === 'lost') ? say : { do: 'lost' }, who)) };
  return { ...answer, none: writingWords(locale).search.none('', place?.name ?? null) };
}

/** What they can pay, as the search reads it (search/understand.ts), so that the link to all of it finds the same. */
const COIN_NAMES: Readonly<Record<string, string>> = { USD: 'dólares', NIO: 'córdobas', GTQ: 'quetzales', HNL: 'lempiras', CRC: 'colones', PAB: 'balboas', $: 'dólares' };
function limitOf({ most, least, coin }: Details): string {
  const named = coin ? ` ${COIN_NAMES[coin] ?? ''}` : '';
  return most !== undefined && least !== undefined ? `entre ${least} y ${most}${named}` : most !== undefined ? `hasta ${most}${named}` : least !== undefined ? `desde ${least}${named}` : '';
}

type Way = { from?: Town; to: Town };
/** "De Masaya a Managua", or a bus to somewhere. What there is to carry, or to buy on the way, is another thing. */
function wayIn({ from, to, home, at: there, bare }: Details, whole: string): Way | null {
  // "Vivo en Diriamba y estudio en Managua, ¿a qué hora sale el bus?"
  if (!to && home && there && BY_BUS.test(whole)) return { from: home, to: there };
  if (!to || !ON_THE_WAY.test(whole) || understand(wantedIn(bare)).groups.some(({ thing, said }) => thing && !ON_THE_WAY.test(said))) return null;
  return { ...(from ? { from } : {}), to };
}
/** Between towns only how far it is can be known here. What is missing is said as missing, and who may know it. */
function onTheWay({ from, to }: Way, details: Details, { t, locale, today }: { t: Translator; locale: Locale; today: string }): Answer {
  const words = detailWords(locale);
  const km = between(from, to);
  return {
    understood: saidBack({ ...details, bare: '' }, '', { locale, today }),
    facts: { rows: [...(km ? [{ label: words.way(from!.name, to.name), amount: words.km(km) }] : []), { label: words.timetable }, { label: words.fare }], ...(km ? { small: words.trip } : {}) },
    says: { lines: [words.noTimetables], links: [], chips: [] },
    door: asDoor({ href: '/movilidad', house: 'movilidad' }, t), found: [],
  };
}

/** Her question, what she knows already, and that the answer goes on in the same sentence. */
async function asksFor(executor: Executor, say: Extract<Say, { do: 'ask' }>, who: Parameters<typeof reply>[2]): Promise<Pick<Answer, 'says' | 'understood'>> {
  const { lines, chips } = await reply(executor, say, who);
  return { understood: usedIn(say.sum, say.given, who.locale), says: { lines: lines.slice(-1), adds: true, small: detailWords(who.locale).add, links: [], chips } };
}

/** Somebody's birthday, in the middle of a sentence: the video with their name, and when it is. */
function birthdayOf(whole: string, { when }: Details, { t, locale, today, talk }: { t: Translator; locale: Locale; today: string; talk: boolean }): Pick<Answer, 'door' | 'says'> | null {
  const door = BIRTHDAY.test(whole) ? doorOf('cumpleaños') : null;
  if (!door || (!talk && isClosed(door.href))) return null;
  const { birthday } = detailWords(locale);
  const away = when ? Math.round((Date.parse(when.date) - Date.parse(today)) / 86_400_000) : null;
  return { door: asDoor(door, t), ...(when && away !== null && away >= 0 ? { says: { lines: [away === 0 ? birthday.today : away === 1 ? birthday.tomorrow : birthday.on(dayName(when.date, locale))], links: [], chips: [] } } : {}) };
}

/** "Arroz", by itself, is what it costs as much as where to buy it: the price of their country's own office, when it has one. */
async function priceOf(executor: Executor, thing: string, about: About, who: Parameters<typeof reply>[2]): Promise<Reply | null> {
  if (!about.country) return null;
  const say = talkWithCare([about.locale === 'es' ? `cuánto cuesta ${thing}` : `how much is ${thing}`], about);
  if (say.do !== 'food' || say.basket) return null;
  const priced = await reply(executor, { ...say, country: about.country }, who);
  return priced.small ? { ...priced, chips: [] } : null;
}
