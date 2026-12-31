import { guidesContent } from '@/i18n/guides';
import type { Locale } from '@/i18n/config';
import { sumWords } from '@/i18n/guides/sums';
import { writingWords } from '@/i18n/writing';
import { greetingWords, put } from '@/i18n/greeting';
import { startAt } from '@/ui/greeting/link';
import { papersWords } from '@/i18n/papers';
import { posterWords } from '@/i18n/poster';
import { PAPERS_PAGE } from '@/ui/papers/link';
import { posterAt } from '@/ui/poster/link';
import { batchWords } from '@/i18n/batch';
import { cutsWords } from '@/i18n/cuts';
import { studyWords } from '@/i18n/study';
import { CUT_RULES } from '@/config/cuts';
import { BATCH_PAGE, batchAt } from '@/ui/batch/link';
import { sayBatch } from '@/ui/batch/say';
import { CUTS_PAGE, jobAt } from '@/ui/cuts/link';
import { STUDY_PAGE } from '@/ui/study/link';
import { outOfOne, planCuts } from '@/ui/cuts/plan';
import { sayPlan, withUnit } from '@/ui/cuts/say';
import { bladeOf } from './cuts';
import { instantToWallTime } from '@/server/time/zoned';
import { formatLocalPrice, intlLocale } from '@/ui/mercadito/format';
import { countriesOf, factsOf, type FactBlock } from '../guides/answer';
import { EMERGENCY } from '../guides/facts';
import { guide, type GuideId } from '../guides/library';
import { isPayCountry, PAY_CURRENCY } from '../guides/pay';
import { longDay, type Given, type SumAnswer } from '../guides/sum-answer';
import type { SumKind } from '../guides/sum-kinds';
import type { LetterKind } from '../letters/kinds';
import { prepareLetter } from '../letters/prepare';
import type { RoxiResultItem } from '../service';
import { guideOf, paperOf, type Intent } from './intents';
import type { List } from './list';
import { answerAid } from './reply-aid';
import { answerReturn } from './reply-returning';
import { answerScam } from './reply-scam';
import type { Crowd } from '../shield';
import { choices } from './sums-in-words';
import { AT_A_LOSS, type Place, type Say } from './talk';

/**
 * What Roxi answers with what she carries with her: the guides, the sums, the emergency numbers and the signs of a fraud. No
 * database and no network, so it runs on the server (reply.ts) and on a telephone without signal (ui/roxi/away.ts).
 */
export type Link = { label: string; href: string; strong?: true };
export type Reply = {
  lines: string[];
  /** The first line is the whole answer: a number, or how many days. */
  big?: true;
  /** It is a warning: `stop`, do not do it; `care`, look twice. Drawn with its own sign, for whoever only looks. */
  tone?: 'stop' | 'care';
  sum?: { answer: SumAnswer; used: string[]; after: string[] };
  guide?: { title: string; steps: readonly string[] };
  facts?: FactBlock[];
  /** They asked for a price, a telephone or a number of days: how to do it comes after. */
  factsFirst?: true;
  found?: RoxiResultItem[];
  /** The ad she wrote with them, as it will be. */
  ad?: { title: string; price: string; facts: string; text: string };
  /** A text of theirs, ready to copy and to change (reply-lesson.ts). */
  made?: string;
  /** Amounts with their names: what somebody sold, or who owes them. */
  rows?: Array<{ label: string; amount: string; link?: Link }>;
  /** Their shopping list as it is now. `version`: only of a member's, who has it on the server; anybody else's stays on their telephone. */
  list?: List & { version?: number };
  /** What to know about them, in small letters. */
  small?: string;
  phones?: Array<{ label: string; number: string }>;
  /** The numbers of every country, for whoever is in danger and did not say where. */
  everywhere?: string[];
  links: Link[];
  /** What she asks or advises after all of that, right above what to press. */
  asks?: string;
  /** What to press to answer: sent as if they had written it. */
  chips: string[];
  /** The chips are numbered, so that on WhatsApp "2" is an answer. */
  pick?: true;
  /** She is going to tell them something: this is when to ask whether the telephone may ring. */
  alert?: true;
  /** A person of the team has to answer (WhatsApp). */
  handover?: true;
  /** An AI wrote these lines, and not the exact part (mind/think.ts): it is said under them. A line that begins with "- " is a point of a list. */
  thought?: true;
  /** What the brain understood that they want, in words that the exact part knows. Said back, and it is what counts of this message from now on. */
  as?: string;
};

export type Who = {
  locale: Locale;
  place: Place;
  now: Date;
  timeZone: string;
  member?: { userId: string; sessionId: string };
  /** The shopping list of whoever has no account: it lives on their telephone, and comes with the message. */
  list?: List;
  /** Whoever is asking, as the limits of use name them: 'user:…', 'network:…' or a conversation of WhatsApp. For the shield, which seals it (shield.ts). */
  from?: string;
  /** Others brought the same message (shield.ts). */
  crowd?: Crowd;
  /** The page names each message, so that the same "yes" sent twice by a bad connection writes once in the notebook. */
  turn?: string;
};
export const NOTHING: Reply = { lines: [], links: [], chips: [] };
/** The way to an account, coming back here. */
export const joinLinks = (locale: Locale): Link[] => [{ label: writingWords(locale).memory.join, href: '/register', strong: true }, { label: writingWords(locale).memory.enter, href: '/login?next=/roxi/chat' }];
/** On WhatsApp nothing of theirs is kept: where it is. */
export const HERE = '/roxi/chat';

const TEAM_WHATSAPP = 'https://wa.me/50558365522';
/** "Si huele a gas: sin fuego ni interruptores, abre, sal y llama a los bomberos." */
const GAS_STEP = 1;
/** The eight nearest. */
const COUNTRIES_SHOWN = 8;
/** A few doors to start with, one of each kind of thing she does. */
export const STARTERS = ['sell', 'leaving_job', 'papers_id', 'pricing', 'loan_cost', 'write_letter'] as const satisfies readonly GuideId[];

export const titleOf = (what: Intent, locale: Locale): string => {
  const paper = paperOf(what);
  const id = guideOf(what);
  return paper ? prepareLetter(paper, {}, locale, '').paper : id ? guidesContent(locale).guides[id].title : writingWords(locale).search.button;
};
export const guideLink = (id: GuideId, locale: Locale, country?: string): Link => ({ label: writingWords(locale).guide.more, href: `/roxi/guias/${id}${country && countriesOf(guide(id)).includes(country) ? `?pais=${country}` : ''}` });

/** What she understood, said back: whoever reads it sees at once if a number is wrong. */
export function usedIn(kind: SumKind, given: Given, locale: Locale): string[] {
  const words = sumWords(locale);
  const number = (value: string) => new Intl.NumberFormat(intlLocale(locale), { maximumFractionDigits: 2 }).format(Number(value));
  const wage = (value: string) => (isPayCountry(given.country) ? formatLocalPrice(Math.round(Number(value) * 100), PAY_CURRENCY[given.country], locale) : number(value));
  const named: Partial<Record<string, (value: string) => string>> = {
    country: (value) => words.countries[value] ?? value, ending: (value) => words.endings[value as keyof typeof words.endings] ?? value,
    every: (value) => words.every[value as keyof typeof words.every] ?? value, start: (value) => longDay(value, locale), end: (value) => longDay(value, locale), by: (value) => longDay(value, locale), monthly: wage,
  };
  const label: Partial<Record<string, string>> = { country: words.ui.country, ...words.fields, target: words.bars.goal, ...(kind === 'loan' ? { every: words.fields.payEvery } : {}), ...(kind === 'power' ? { hours: words.fields.hoursDay } : {}), each: words.fields.pay };
  if (kind === 'saving') label.each = words.fields.every;
  return Object.entries(given).flatMap(([key, value]) => {
    if (!value || !label[key] || (kind === 'saving' && key === 'every' && given.each)) return [];
    const said = named[key]?.(value) ?? number(value);
    return [`${label[key]}: ${kind === 'saving' && key === 'each' ? `${said}, ${(named.every!(given.every ?? 'week')).toLowerCase()}` : said}${key === 'gain' || key === 'tip' ? '\u00a0%' : ''}`];
  });
}

const paperLink = (kind: LetterKind, given: Record<string, string>, locale: Locale): Link => ({ label: prepareLetter(kind, given, locale, '').paper, href: prepareLetter(kind, given, locale, '').link });

/** Null: it has to be looked up, kept or asked to somebody. */
export function known(say: Say & { country?: string }, who: Who): Reply | null {
  const { locale, place, now, timeZone, member } = who;
  const words = writingWords(locale);
  const guides = guidesContent(locale);
  const web = place === 'web';
  const nothing = NOTHING;
  const countryChips = (codes: readonly string[]) => codes.map((code) => guides.countries[code] ?? code);

  switch (say.do) {
    case 'ask': {
      const options = choices(say.slot);
      return {
        ...nothing,
        lines: [say.why === 'unsure' ? words.asked.guess : say.why === 'by_day' ? words.asked.byDay : say.again ? words.asked.again : say.first ? words.asked[say.sum] : '', say.why === 'by_day' ? '' : words.ask[say.slot]].filter(Boolean),
        chips: !options ? [] : 'countries' in options ? countryChips(options.countries) : options.endings.map((key) => sumWords(locale).endings[key]),
      };
    }
    case 'no_sum': return { ...nothing, lines: [words.used.noSum], links: [guideLink(say.guide, locale)] };
    case 'sum': {
      const { letter } = guide(say.guide);
      const paper: LetterKind | undefined = say.sum === 'leaving_job' ? (say.given.ending === 'fired' ? 'pay_claim' : say.given.ending === 'resigned' ? 'resignation' : undefined) : letter;
      return {
        ...nothing,
        sum: { answer: say.answer, used: usedIn(say.sum, say.given, locale), after: [words.used.wrong, ...(say.sum === 'leaving_job' && !say.given.vacation ? [words.used.askVacation] : [])] },
        links: [...(paper ? [paperLink(paper, {}, locale)] : []), guideLink(say.guide, locale, say.country)],
      };
    }
    case 'aid': return answerAid(say, locale, now);
    case 'return': return answerReturn(say, locale, now);
    case 'greet': { const { chat } = greetingWords(locale); return { ...nothing, lines: [say.name ? put(chat.ready, { name: say.name }) : chat.plain], links: [{ label: chat.button, href: startAt(say.occasion, say.name), strong: true }] }; }
    case 'papers': { const { chat } = papersWords(locale); return { ...nothing, lines: [chat.line], small: chat.how, links: [{ label: chat.button, href: PAPERS_PAGE, strong: true }] }; }
    case 'poster': {
      const { chat } = posterWords(locale);
      const { kind, title, price, currency } = say;
      const cost = price && currency ? formatLocalPrice(Math.round(Number(price) * 100), currency, locale) : price;
      return { ...nothing, lines: [title ? put(chat.ready, { title }) : chat.plain], links: [{ label: chat.button, href: posterAt({ kind, title, ...(cost ? { price: cost } : {}) }), strong: true }] };
    }
    case 'batch': {
      const all = batchWords(locale);
      if (say.how === 'ask') return { ...nothing, lines: [all.chat.ask], links: [{ label: all.page.h1, href: BATCH_PAGE }] };
      const told = sayBatch(say.batch, all, locale);
      return { ...nothing, lines: [[told.reach ? `${told.reach}.` : '', told.first].filter(Boolean).join(' '), told.want ? `${told.want} ${told.buy.join(', ')}.` : told.enough, told.unknown].filter(Boolean), links: [{ label: all.chat.button, href: batchAt(say.batch), strong: true }] };
    }
    case 'cuts': {
      const all = cutsWords(locale);
      const { chat } = all;
      if (say.how === 'ask') return { ...nothing, lines: [chat.askPieces], links: [{ label: all.page.h1, href: CUTS_PAGE }] };
      const { job } = say;
      const blade = CUT_RULES.blades[job.blade];
      const seen = { label: chat.button, href: jobAt(job), strong: true as const };
      const counted = put(chat.blade, { mm: bladeOf(job) });
      if (say.how === 'one') {
        const n = outOfOne(job.bar, blade, say.length);
        return { ...nothing, lines: [put(chat.outOf, { bar: withUnit(job.bar, job, all), n, length: withUnit(say.length, job, all), left: withUnit(Math.max(0, job.bar - n * (say.length + blade)), job, all) }), counted], links: [n && n <= CUT_RULES.pieces ? { ...seen, href: jobAt({ ...job, pieces: [{ length: say.length, count: n }] }) } : { label: all.page.h1, href: CUTS_PAGE }] };
      }
      const plan = planCuts(job.bar, blade, job.pieces);
      const longest = Math.max(...job.pieces.map(({ length }) => length));
      if (!plan) return { ...nothing, lines: [put(all.tooLong, { length: withUnit(longest, job, all), bar: withUnit(job.bar, job, all) })], links: [seen] };
      const told = sayPlan(job, plan, all);
      return { ...nothing, lines: [`${told.buy}. ${told.sure}`, ...told.bars.map(({ title, pieces, left }) => `${title}: ${pieces} (${left}).`), [told.apart, counted].filter(Boolean).join(' '), all.page.check], links: [seen] };
    }
    case 'ask_country': return { ...nothing, lines: [say.again ? words.asked.again : '', words.guide.askCountry].filter(Boolean), chips: countryChips(countriesOf(guide(say.id))) };
    case 'guide': {
      const entry = guide(say.id);
      const { title, steps } = guides.guides[say.id];
      const known = countriesOf(entry);
      const elsewhere = say.country && known.length && !known.includes(say.country);
      const facts = factsOf(say.id, say.country, locale);
      return {
        ...nothing,
        lines: elsewhere ? [words.guide.noFacts(guides.countries[say.country!] ?? say.country!)] : [],
        guide: { title, steps },
        facts,
        ...(known.length && facts.length ? { factsFirst: true as const } : {}),
        links: [
          ...(entry.sum ? [{ label: words.guide.calculate, href: `/roxi/guias/${say.id}#calcular` }] : []),
          ...(entry.letter ? [paperLink(entry.letter, {}, locale)] : []),
          // A tool made for this very thing is called by its name, and comes first.
          ...(entry.open === STUDY_PAGE ? [{ label: studyWords(locale).make, href: entry.open, strong: true as const }] : entry.open ? [{ label: guides.ui.openPage, href: entry.open }] : []),
          guideLink(say.id, locale, say.country),
        ],
      };
    }
    case 'paper': {
      const { paper, link } = prepareLetter(say.kind, say.given, locale, '');
      const { money: amount, currency } = say.given;
      return {
        ...nothing,
        lines: [words.paper.ready(paper), ...(amount ? [words.paper.amount(currency ? formatLocalPrice(Math.round(Number(amount) * 100), currency, locale) : amount)] : []), words.paper.how],
        links: [{ label: words.ui.openPaper, href: link, strong: true }],
      };
    }
    case 'choose': return { ...nothing, lines: [...words.say.choose], chips: [...say.options.map((what) => titleOf(what, locale)), words.say.somethingElse], pick: true };
    case 'danger': {
      const numbers = say.country ? EMERGENCY[say.country] : undefined;
      const police = { label: words.danger.police, key: 'police' } as const;
      const ambulance = { label: words.danger.ambulance, key: 'ambulance' } as const;
      const fire = { label: guides.emergency.fire, key: 'fire' } as const;
      const order = { violence: [police, ambulance], crime: [police, ambulance], self_harm: [ambulance, police], gas: [fire, ambulance], emergency: [ambulance, fire, police] }[say.what];
      return {
        ...nothing,
        // About gas, the one step of the guide that was read in an official source.
        lines: say.what === 'gas' ? [guides.guides.home_repair.steps[GAS_STEP]!, ...words.danger.emergency] : [...words.danger[say.what === 'crime' ? 'emergency' : say.what]],
        ...(numbers ? { phones: order.map(({ label, key }) => ({ label, number: numbers[key] })) } : { everywhere: Object.entries(EMERGENCY).slice(0, COUNTRIES_SHOWN).map(([code, lines]) => `${guides.countries[code]}: ${order.map(({ label, key }) => `${label.toLowerCase()} ${lines[key]}`).join(', ')}`) }),
        links: say.what === 'violence' ? [{ label: words.danger.violeta, href: '/violeta' }] : say.what === 'self_harm' ? [{ label: words.danger.professionals, href: '/services' }] : [{ label: guides.guides.emergency.title, href: '/roxi/guias/emergency' }],
        chips: numbers || !web ? [] : countryChips(Object.keys(EMERGENCY).slice(0, COUNTRIES_SHOWN)),
        // Somebody of the team should see it, besides the numbers.
        ...(!web && (say.what === 'violence' || say.what === 'self_harm') ? { handover: true as const } : {}),
      };
    }
    case 'words': {
      const { key } = say;
      // Their own ads are looked up (reply.ts).
      if (key === 'my_ads' && web && member) return null;
      if (key === 'human') return web ? { ...nothing, lines: [...words.say.human], links: [{ label: 'WhatsApp', href: TEAM_WHATSAPP, strong: true }] } : { ...nothing, lines: [...words.say.humanHere], handover: true };
      // Nobody is written to first; and here she stays out of the conversation from now on.
      if (key === 'stop') return { ...nothing, lines: [...words.say.stop], ...(web ? {} : { handover: true as const }) };
      // On WhatsApp the team is right there.
      if (key === 'sorry' && !web) return { ...nothing, lines: [words.say.sorry[0]!, ...words.say.humanHere], handover: true };
      const chips = key === 'hello' || key === 'can_do' || key === 'other' ? STARTERS : key === 'weather' ? (['storm'] as Intent[]) : [];
      const links: Partial<Record<typeof key, Link[]>> = {
        can_do: [{ label: words.lesson.page.link, href: '/roxi/pidele' }, { label: words.ui.guides, href: '/roxi/guias' }], yavaya: [{ label: words.search.about, href: '/about' }], my_ads: [{ label: words.search.mine, href: '/mercadito/mine', strong: true }],
        asks_seller: [{ label: words.search.button, href: '/mercadito' }], no_shop: [{ label: words.search.button, href: '/mercadito' }], legal: [{ label: words.search.lawyers, href: '/services/new', strong: true }],
        my_account: [{ label: words.search.account, href: '/account', strong: true }, { label: words.search.leave, href: '/account/delete' }], sorry: [{ label: 'WhatsApp', href: TEAM_WHATSAPP }],
        health: [{ label: words.search.care, href: '/salud' }, { label: guides.guides.emergency.title, href: '/roxi/guias/emergency' }],
      };
      return { ...nothing, lines: [...words.say[key]], chips: chips.map((what) => titleOf(what, locale)), links: links[key] ?? [] };
    }
    case 'scam': case 'ask_scam': return answerScam(say, who);
    case 'math': return { ...nothing, lines: [say.line], big: true };
    case 'date': {
      const write = (how: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(intlLocale(locale), { timeZone, ...how }).format(now);
      const today = instantToWallTime(now, timeZone).slice(0, 10);
      if (say.to) return { ...nothing, big: true, lines: [sumWords(locale).answers.days(Math.round((Date.parse(say.to) - Date.parse(today)) / 86_400_000)), longDay(say.to, locale)] };
      return { ...nothing, lines: [words.say.today(write({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })), ...(say.hour ? [words.say.now(write({ hour: 'numeric', minute: '2-digit', hour12: true }))] : [])] };
    }
    case 'lost': return { ...nothing, lines: [...words.say.lost], chips: AT_A_LOSS.map((what) => titleOf(what, locale)), links: [{ label: words.lesson.page.link, href: '/roxi/pidele' }, { label: words.ui.guides, href: '/roxi/guias' }], pick: true };
    default: return null;
  }
}
