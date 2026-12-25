import 'server-only';
import { ROXI_PLANS } from '@/config/business-rules';
import { createTranslator, type Locale } from '@/i18n';
import type { MessageKey } from '@/i18n';
import { guidesContent } from '@/i18n/guides';
import { sumWords } from '@/i18n/guides/sums';
import { writingWords } from '@/i18n/writing';
import type { Executor } from '@/server/db/client';
import { DomainError } from '@/server/errors';
import { instantToWallTime, wallTimeToInstant } from '@/server/time/zoned';
import { formatLocalPrice, intlLocale } from '@/ui/mercadito/format';
import { countriesOf, factsOf, type FactBlock } from '../guides/answer';
import { EMERGENCY } from '../guides/facts';
import { guide, type GuideId } from '../guides/library';
import { listen } from '../guides/listen';
import { isPayCountry, PAY_CURRENCY } from '../guides/pay';
import { longDay, type Given, type SumAnswer } from '../guides/sum-answer';
import type { SumKind } from '../guides/sum-kinds';
import { currentPlan } from '../credits';
import { addItem, cleanBody, itemsAvailable, listItems, nextDue, privateCount } from '../items';
import type { LetterKind } from '../letters/kinds';
import { prepareLetter } from '../letters/prepare';
import { memoryState } from '../memory';
import { neverKept, SENSITIVE_TOPICS, topicOf } from '../never-keep';
import { OPEN_STATUSES } from '@/server/domains/mercadito/rules';
import { sellerListings } from '@/server/domains/mercadito/service';
import { placeCode, roxiPriceCheck, roxiSearch, type RoxiResultItem } from '../service';
import { memberClock } from '../world';
import { called } from './called';
import { guideOf, paperOf, type Intent } from './intents';
import type { List } from './list';
import { moneyOf } from './money';
import { answerAd } from './reply-ad';
import { answerBook, answerNote } from './reply-book';
import { answerFood } from './reply-food';
import { answerDates } from './reply-dates';
import { answerJourney } from './reply-journey';
import { answerList } from './reply-list';
import { answerScam } from './reply-scam';
import { choices } from './sums-in-words';
import { AT_A_LOSS, type Place, type Say } from './talk';

/**
 * What Roxi answers in writing: talk.ts decided what to say, and here it is looked up, worked out or kept. Every fact
 * comes from the same place as on the pages (the guides, the sums, the ads), and what she does not know she says.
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
  /** What she asks after all of that, right above what to press. */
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
  /** The page names each message, so that the same "yes" sent twice by a bad connection writes once in the notebook. */
  turn?: string;
};
export const NOTHING: Reply = { lines: [], links: [], chips: [] };
/** The way to an account, coming back here. */
export const joinLinks = (locale: Locale): Link[] => [{ label: writingWords(locale).memory.join, href: '/register', strong: true }, { label: writingWords(locale).memory.enter, href: '/login?next=/roxi/chat' }];
/** On WhatsApp nothing of theirs is kept: where it is. */
export const HERE = '/roxi/chat';

const TEAM_WHATSAPP = 'https://wa.me/50558365522';
const [FACTS_SHOWN, ADS_SHOWN] = [12, 8];
/** "Si huele a gas: sin fuego ni interruptores, abre, sal y llama a los bomberos." */
const GAS_STEP = 1;
/** The eight nearest. */
const COUNTRIES_SHOWN = 8;
/** A few doors to start with, one of each kind of thing she does. */
export const STARTERS = ['sell', 'leaving_job', 'papers_id', 'pricing', 'loan_cost', 'write_letter'] as const satisfies readonly GuideId[];

const titleOf = (what: Intent, locale: Locale): string => {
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

/** When a reminder rings: the clock of whoever asked, and never in the past. */
export function ringsAt(say: Extract<Say, { do: 'remind' }>, now: Date, timeZone: string): Date {
  if (say.soon) return new Date(Math.ceil((now.getTime() + say.soon * 60_000) / 60_000) * 60_000);
  let due = wallTimeToInstant(`${say.day}T${say.hour}`, timeZone) ?? new Date(now.getTime() + 86_400_000);
  const next = (from: Date) => (say.repeat === 'none' ? null : nextDue(from, say.repeat, timeZone)) ?? new Date(from.getTime() + 86_400_000);
  while (due <= now) due = next(due);
  // "De lunes a viernes", said on a Saturday.
  if (say.repeat === 'weekdays') due = nextDue(new Date(due.getTime() - 86_400_000), 'weekdays', timeZone) ?? due;
  return due;
}
function ringsWords(due: Date, timeZone: string, locale: Locale): string {
  const write = (how: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(intlLocale(locale), { timeZone, ...how }).format(due);
  return writingWords(locale).remind.at(write({ weekday: 'long', day: 'numeric', month: 'long' }), write({ hour: 'numeric', minute: '2-digit', hour12: true }));
}

/** Takes "-", ":" and " " out of "2026-12-26 17:00". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%5B-%3A%5D */
const MARKS = /[-:]/g;
const QUARTER = 15 * 60_000;
export function calendarLink(title: string, due: Date, timeZone: string, say: Extract<Say, { do: 'remind' }>): string {
  const wall = (at: Date) => `${instantToWallTime(at, timeZone).replace(MARKS, '').replace(' ', 'T')}00`;
  const hours = (n: number) => `HOURLY;INTERVAL=${n}`;
  const often = { none: '', h4: hours(4), h6: hours(6), h8: hours(8), h12: hours(12), daily: 'DAILY', weekdays: 'WEEKLY;BYDAY=MO,TU,WE,TH,FR', weekly: 'WEEKLY', monthly: 'MONTHLY', yearly: 'YEARLY' }[say.repeat];
  return `https://calendar.google.com/calendar/render?${new URLSearchParams({ action: 'TEMPLATE', text: title, dates: `${wall(due)}/${wall(new Date(due.getTime() + QUARTER))}`, ctz: timeZone, ...(often ? { recur: `RRULE:FREQ=${often}` } : {}) }).toString()}`;
}

export async function reply(executor: Executor, say: Say & { country?: string }, who: Who): Promise<Reply> {
  const { locale, place, now, timeZone, member } = who;
  const t = createTranslator(locale);
  const words = writingWords(locale);
  const guides = guidesContent(locale);
  const web = place === 'web';
  const nothing = NOTHING;
  const join = joinLinks(locale);
  const refused = (error: unknown): string => {
    if (!(error instanceof DomainError)) throw error;
    return t(error.messageKey as MessageKey, error.details as Record<string, string | number>);
  };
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
          ...(entry.open ? [{ label: guides.ui.openPage, href: entry.open }] : []),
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
    case 'search': {
      if (say.scope === 'services') return { ...nothing, lines: [words.search.services], links: [{ label: words.search.openServices, href: '/services/new', strong: true }] };
      if (!say.query && say.scope === 'mercadito') return { ...nothing, lines: [words.search.what] };
      const page = { mercadito: '/mercadito', animals: '/animals', work: '/work' }[say.scope];
      const look = (query: string | undefined) => roxiSearch(executor, { userId: member?.userId ?? '', locale, t, scope: say.scope, query, place: say.place });
      // Animals have a name, not a description, and offers of work are few: when the words find nothing, all of them are shown.
      const tries: Array<string | undefined> = [...(say.scope === 'animals' ? [] : called(say.query)), ...(say.scope === 'mercadito' ? [] : [undefined])];
      let result: Awaited<ReturnType<typeof look>> | null = null;
      let asked = false;
      for (const query of tries) {
        result = await look(query);
        asked = query !== undefined;
        if (result.items.length) break;
      }
      const href = `${page}${say.scope === 'mercadito' && say.query ? `?q=${encodeURIComponent(say.query)}` : ''}`;
      if (!result?.items.length) {
        return {
          ...nothing,
          // On WhatsApp she cannot tell them herself, so she does not offer it.
          lines: [say.scope === 'work' ? words.search.noWork : say.scope === 'animals' ? words.search.noAnimals : words.search.none(say.query, result?.place ?? null), say.scope === 'animals' ? '' : web ? words.watch.offer : say.scope === 'work' ? '' : words.search.noneNext].filter(Boolean),
          chips: web && say.scope !== 'animals' ? [words.watch.yes] : [],
          links: [{ label: words.search.see, href, ...(web && say.scope !== 'animals' ? {} : { strong: true as const }) }, ...(say.scope === 'work' ? [guideLink('find_work', locale)] : [])],
        };
      }
      const missed = !asked && say.query && say.scope === 'work' ? [words.search.none(say.query, result.place)] : [];
      return { ...nothing, lines: [...missed, result.more ? words.search.found(result.items.length, result.place) : asked ? words.search.found(1, result.place) : words.search.foundAll(result.place)], found: result.items, links: [{ label: words.search.see, href }] };
    }
    case 'price': {
      let answer = null;
      for (const query of called(say.query)) {
        answer = await roxiPriceCheck(executor, { locale, query, place: say.place });
        if (answer.enough) break;
      }
      const links = [guideLink('fair_price', locale)];
      return answer?.enough ? { ...nothing, lines: [words.price.range(answer.low, answer.high, answer.found), words.price.middle(answer.median)], links } : { ...nothing, lines: [words.price.few], links };
    }
    case 'food': return answerFood(executor, say, who);
    case 'journey': case 'ask_journey': return answerJourney(executor, say, who);
    case 'expires': case 'ask_expires': case 'went': return answerDates(executor, say, who);
    case 'choose': return { ...nothing, lines: [...words.say.choose], chips: [...say.options.map((what) => titleOf(what, locale)), words.say.somethingElse], pick: true };
    case 'ask_remind': return { ...nothing, lines: [say.again ? words.asked.again : '', words.remind[say.what]].filter(Boolean) };
    case 'remind': {
      const due = ringsAt(say, now, timeZone);
      const once = ringsWords(due, timeZone, locale);
      const when = say.repeat === 'none' ? once : `${once}, ${words.remind.repeat[say.repeat]}`;
      const calendar: Link = { label: words.remind.calendar, href: calendarLink(say.title, due, timeZone, say), strong: true };
      const line = words.remind.line(say.title, when);
      if (!member || !itemsAvailable()) return { ...nothing, lines: [line, words.remind.account], links: [calendar, ...(web && !member ? join.map(({ label, href }) => ({ label, href })) : [])] };
      if (!say.sure) return { ...nothing, lines: [words.remind.sure, line], chips: [words.remind.yes, words.remind.no] };
      const mine: Link = { label: words.memory.page, href: '/roxi/memory' };
      try {
        // Without a plan that repeats she says it once, and the telephone's own calendar repeats it for nothing.
        const repeats = say.repeat === 'none' || ROXI_PLANS[(await currentPlan(executor, member.userId)).plan].recurringReminders;
        // The same "yes" sent twice, by a bad connection, keeps one.
        const already = (await listItems(executor, member.userId, 'reminder')).some((item) => !item.done && item.title === say.title && item.dueAt?.getTime() === due.getTime());
        if (!already) await addItem(executor, member.userId, { kind: 'reminder', body: cleanBody({ title: say.title, by: 'roxi' }), dueAt: due, repeat: repeats ? say.repeat : 'none' });
        return repeats ? { ...nothing, lines: [words.remind.saved(when)], alert: true, links: [mine] } : { ...nothing, lines: [words.remind.saved(once), words.remind.once], alert: true, links: [calendar, mine] };
      } catch (error) {
        return { ...nothing, lines: [refused(error)], links: [calendar, mine] };
      }
    }
    case 'ask_remember': return !web ? { ...nothing, lines: [words.memory.here] } : member ? { ...nothing, lines: [words.memory.what] } : { ...nothing, lines: [words.memory.account], links: join };
    case 'remember': {
      if (!web) return { ...nothing, lines: [words.memory.here] };
      const never = neverKept(say.text);
      if (never) return { ...nothing, lines: [t(`roxi.memory.error.never_${never}` as MessageKey)] };
      if (!member) return { ...nothing, lines: [words.memory.account], links: join };
      const topic = topicOf(say.text, undefined);
      const { permission } = await memoryState(executor, member.userId, member.sessionId, now);
      const may = topic && SENSITIVE_TOPICS.includes(topic) ? permission.sensitive : permission.general;
      if (!say.sure && !may) return { ...nothing, lines: [words.memory.ask, `«${say.text}»`], chips: [words.remind.yes, words.remind.no] };
      try {
        const already = (await listItems(executor, member.userId, 'fact')).some((item) => item.title === say.text);
        if (!already) await addItem(executor, member.userId, { kind: 'fact', body: cleanBody({ title: say.text, by: 'roxi' }) });
        return { ...nothing, lines: [words.memory.saved(say.text)], links: [{ label: words.memory.page, href: '/roxi/memory' }] };
      } catch (error) {
        return { ...nothing, lines: [refused(error)], links: [{ label: words.memory.page, href: '/roxi/memory' }] };
      }
    }
    case 'memory': {
      if (!web) return { ...nothing, lines: [words.memory.here] };
      if (!member) return { ...nothing, lines: [words.memory.account], links: join };
      const page: Link = { label: words.memory.page, href: '/roxi/memory' };
      const facts = (await listItems(executor, member.userId, 'fact')).filter((item) => item.title);
      const asked = new Set(listen(say.about).map(({ sound }) => sound).filter((sound) => sound.length > 3));
      // "¿Cómo se llama mi hija?" is answered with what mentions her, not with everything.
      const about = facts.map((item) => ({ title: item.title, shared: listen(item.title).filter(({ sound }) => asked.has(sound)).length })).filter(({ shared }) => shared > 0).sort((a, b) => b.shared - a.shared);
      if (about.length) return { ...nothing, lines: [words.memory.found, ...about.slice(0, 3).map(({ title }) => `«${title}»`)], links: [page] };
      const due = (await listItems(executor, member.userId, 'reminder')).filter((item) => !item.done && item.dueAt && item.title).slice(0, 5);
      const hidden = await privateCount(executor, member.userId);
      return {
        ...nothing,
        lines: [
          ...(facts.length ? [words.memory.know, ...facts.slice(-FACTS_SHOWN).map((item) => `«${item.title}»`)] : [words.memory.nothing]),
          ...(due.length ? [words.memory.reminders, ...due.map((item) => words.remind.line(item.title, ringsWords(item.dueAt!, timeZone, locale)))] : []),
          ...(hidden ? [words.memory.private(hidden)] : []),
        ],
        links: [page],
      };
    }
    case 'forget': return !web ? { ...nothing, lines: [words.memory.here] } : member ? { ...nothing, lines: [words.memory.forget], links: [{ label: words.memory.page, href: '/roxi/memory', strong: true }] } : { ...nothing, lines: [words.memory.account] };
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
      if (key === 'my_ads' && web && member) {
        const open = (await sellerListings(executor, member.userId, locale)).filter(({ status }) => (OPEN_STATUSES as readonly string[]).includes(status));
        if (!open.length) return { ...nothing, lines: [words.mine.none], links: [{ label: words.search.mine, href: '/mercadito/mine' }] };
        return {
          ...nothing, lines: [words.mine.list],
          found: open.slice(0, ADS_SHOWN).map((item) => ({ title: item.title, detail: [formatLocalPrice(item.priceMinor, item.currencyCode, locale), item.placeName, t(`mercadito.status.${item.status}` as MessageKey)].join(' · '), url: `/mercadito/${item.id}/edit`, ...(item.coverMediaId ? { image: `/media/${item.coverMediaId}` } : {}) })),
          links: [{ label: words.search.mine, href: '/mercadito/mine', strong: true }],
        };
      }
      if (key === 'human') return web ? { ...nothing, lines: [...words.say.human], links: [{ label: 'WhatsApp', href: TEAM_WHATSAPP, strong: true }] } : { ...nothing, lines: [...words.say.humanHere], handover: true };
      // Nobody is written to first; and here she stays out of the conversation from now on.
      if (key === 'stop') return { ...nothing, lines: [...words.say.stop], ...(web ? {} : { handover: true as const }) };
      // On WhatsApp the team is right there.
      if (key === 'sorry' && !web) return { ...nothing, lines: [words.say.sorry[0]!, ...words.say.humanHere], handover: true };
      const chips = key === 'hello' || key === 'can_do' || key === 'other' ? STARTERS : key === 'weather' ? (['storm'] as Intent[]) : [];
      const links: Partial<Record<typeof key, Link[]>> = {
        can_do: [{ label: words.ui.guides, href: '/roxi/guias' }], yavaya: [{ label: words.search.about, href: '/about' }], my_ads: [{ label: words.search.mine, href: '/mercadito/mine', strong: true }],
        asks_seller: [{ label: words.search.button, href: '/mercadito' }], no_shop: [{ label: words.search.button, href: '/mercadito' }], legal: [{ label: words.search.lawyers, href: '/services/new', strong: true }],
        my_account: [{ label: words.search.account, href: '/account', strong: true }, { label: words.search.leave, href: '/account/delete' }], sorry: [{ label: 'WhatsApp', href: TEAM_WHATSAPP }],
        health: [{ label: words.search.care, href: '/salud' }, { label: guides.guides.emergency.title, href: '/roxi/guias/emergency' }],
      };
      return { ...nothing, lines: [...words.say[key]], chips: chips.map((what) => titleOf(what, locale)), links: links[key] ?? [] };
    }
    case 'ask_ad': case 'ad': case 'no_ad': return answerAd(executor, say, who);
    case 'ask_note': case 'note': return answerNote(executor, say, who);
    case 'book': return answerBook(executor, say, who);
    case 'ask_watch': return { ...nothing, lines: [words.watch.what] };
    case 'list': return answerList(executor, say, who);
    case 'scam': case 'ask_scam': return answerScam(say, who);
    case 'watch': {
      if (!web) return { ...nothing, lines: [words.watch.here], links: [{ label: words.ui.title, href: HERE }] };
      if (!member) return { ...nothing, lines: [words.watch.account], links: join };
      const place = await placeCode(executor, say.place, locale);
      const local = (await memberClock(executor, member.userId, now)).currency;
      const currency = say.most ? moneyOf(say.currency, local) : undefined;
      const query = say.query || words.watch.job;
      const line = words.watch.line(query, place?.name ?? null, say.most && currency ? formatLocalPrice(Math.round(Number(say.most) * 100), currency, locale) : null);
      if (!say.sure) return { ...nothing, lines: [words.watch.sure, line], chips: [words.watch.yes, words.remind.no] };
      try {
        const already = (await listItems(executor, member.userId, 'watch')).some((item) => !item.done && item.title === line);
        if (!already) await addItem(executor, member.userId, { kind: 'watch', body: cleanBody({ title: line, by: 'roxi', district: say.scope, ...(say.query ? { query: say.query } : {}), ...(currency ? { maxPrice: Number(say.most), currency } : {}), ...(place ? { placeCode: place.code, placeName: place.name } : {}) }) });
        return { ...nothing, lines: [words.watch.saved, line], alert: true, links: [{ label: words.memory.page, href: '/roxi/memory' }] };
      } catch (error) {
        return { ...nothing, lines: [refused(error)], links: [{ label: words.memory.page, href: '/roxi/memory' }] };
      }
    }
    case 'math': return { ...nothing, lines: [say.line], big: true };
    case 'date': {
      const write = (how: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(intlLocale(locale), { timeZone, ...how }).format(now);
      const today = instantToWallTime(now, timeZone).slice(0, 10);
      if (say.to) return { ...nothing, big: true, lines: [sumWords(locale).answers.days(Math.round((Date.parse(say.to) - Date.parse(today)) / 86_400_000)), longDay(say.to, locale)] };
      return { ...nothing, lines: [words.say.today(write({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })), ...(say.hour ? [words.say.now(write({ hour: 'numeric', minute: '2-digit', hour12: true }))] : [])] };
    }
    case 'lost': return { ...nothing, lines: [...words.say.lost], chips: AT_A_LOSS.map((what) => titleOf(what, locale)), links: [{ label: words.ui.guides, href: '/roxi/guias' }], pick: true };
  }
}

/** The same answer as plain text, for WhatsApp: whole addresses, and nothing that needs a screen of ours. */
export function asText(said: Reply, base: string, locale: Locale = 'es'): string {
  const full = (href: string) => (href.startsWith('/') ? `${base}${href}` : href);
  const { sum, guide, facts, factsFirst, found, ad, rows, small, phones, everywhere, links, chips, pick } = said;
  const steps = guide && [`*${guide.title}*`, ...guide.steps.map((step, i) => `${i + 1}. ${step}`)].join('\n');
  const known = (facts ?? []).map((block) => [`*${block.title}*`, ...(block.prices ?? []).map((price) => `${price.label}: ${price.amount}`), ...block.lines, ...(block.phones ?? []).map((phone) => `${phone.label}: ${phone.number}`), block.web, block.note].filter(Boolean).join('\n'));
  const parts: Array<string | false | undefined> = [
    said.as && writingWords(locale).mind.understood(said.as),
    said.lines.join('\n').replaceAll('\n- ', '\n· '),
    sum && [`*${sum.answer.headline}*`, ...sum.answer.details, ...sum.answer.lines.map((line) => `${line.label}: ${line.amount}${line.due ? `. ${line.due}` : ''}`), sum.answer.estimate].filter(Boolean).join('\n'),
    sum && [...(sum.used.length ? sum.used.map((line) => `· ${line}`) : []), ...sum.after].join('\n'),
    ...(factsFirst ? [...known, steps] : [steps, ...known]),
    ad && [`*${ad.title}*`, ad.price, ad.facts, ad.text].filter(Boolean).join('\n'),
    rows?.map((row) => `${row.label}: *${row.amount}*`).join('\n'),
    said.list?.things.map((thing) => `${thing.done ? '✓' : '·'} ${thing.what}`).join('\n'),
    small,
    found?.map((item) => `*${item.title}*\n${item.detail}\n${full(item.url)}`).join('\n\n'),
    phones && phones.map((phone) => `${phone.label}: *${phone.number}*`).join('\n'),
    everywhere?.join('\n'),
    said.asks,
    chips.length > 0 && (pick ? chips.map((chip, i) => `${i + 1}. ${chip}`).join('\n') : chips.map((chip) => `· ${chip}`).join('\n')),
    links.length > 0 && links.map((link) => `${link.label}: ${full(link.href)}`).join('\n'),
    said.thought && `_${writingWords(locale).mind.note}_`,
  ];
  return parts.filter((part): part is string => Boolean(part)).join('\n\n');
}
