import 'server-only';
import { isPlace, understand as lookInto } from '@/server/search/understand';
import { ROXI_PLANS } from '@/config/business-rules';
import { createTranslator, type Locale } from '@/i18n';
import type { MessageKey } from '@/i18n';
import { writingWords } from '@/i18n/writing';
import type { Executor } from '@/server/db/client';
import { DomainError } from '@/server/errors';
import { instantToWallTime, wallTimeToInstant } from '@/server/time/zoned';
import { formatLocalPrice, intlLocale } from '@/ui/mercadito/format';
import { guide } from '../guides/library';
import { listen } from '../guides/listen';
import { currentPlan } from '../credits';
import { addItem, cleanBody, itemsAvailable, listItems, nextDue, privateCount } from '../items';
import { memoryState } from '../memory';
import { neverKept, SENSITIVE_TOPICS, topicOf } from '../never-keep';
import { OPEN_STATUSES } from '@/server/domains/mercadito/rules';
import { sellerListings } from '@/server/domains/mercadito/service';
import { placeCode, roxiPriceCheck, roxiSearch } from '../service';
import { memberClock } from '../world';
import { moneyOf } from './money';
import { answerAd } from './reply-ad';
import { answerAgenda } from './reply-agenda';
import { answerBook, answerNote } from './reply-book';
import { answerFood } from './reply-food';
import { answerDates } from './reply-dates';
import { answerJourney } from './reply-journey';
import { answerList } from './reply-list';
import { answerToday } from './reply-today';
import { answerTogether } from './reply-together';
import { answerBus } from './reply-bus';
import { answerPlans } from './reply-plans';
import { answerTurn } from './reply-turns';
import { guideLink, HERE, joinLinks, known, NOTHING, STARTERS, usedIn, type Link, type Reply, type Who } from './reply-known';
import { type Say } from './talk';

/**
 * What Roxi answers in writing: talk.ts decided what to say, and here it is looked up, worked out or kept. Every fact
 * comes from the same place as on the pages (the guides, the sums, the ads), and what she does not know she says.
 */
export { guideLink, HERE, joinLinks, NOTHING, STARTERS, usedIn, type Link, type Reply, type Who };

const [FACTS_SHOWN, ADS_SHOWN] = [12, 8];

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
  const web = place === 'web';
  const already = known(say, who);
  if (already) return already;
  const nothing = NOTHING;
  const join = joinLinks(locale);
  const refused = (error: unknown): string => {
    if (!(error instanceof DomainError)) throw error;
    return t(error.messageKey as MessageKey, error.details as Record<string, string | number>);
  };

  switch (say.do) {
    case 'search': {
      if (say.scope === 'services') return { ...nothing, lines: [words.search.services], links: [{ label: words.search.openServices, href: '/services/new', strong: true }] };
      if (!say.query && say.scope === 'mercadito') return { ...nothing, lines: [words.search.what] };
      const page = { mercadito: '/mercadito', animals: '/animals', work: '/work' }[say.scope];
      const look = (query: string | undefined) => roxiSearch(executor, { userId: member?.userId ?? '', locale, t, scope: say.scope, query, place: say.place });
      let result = await look(say.query || undefined);
      // A room or a house may be on the board of Hogar as well: what fits there goes first, and is where the link leads.
      const board = say.scope === 'mercadito' && isPlace(lookInto(say.query)) ? await roxiSearch(executor, { userId: member?.userId ?? '', locale, t, scope: 'hogar', query: say.query, place: say.place }) : null;
      const onBoard = board !== null && board.items.length > 0 && (!board.step || !result.items.length || result.step !== undefined);
      if (onBoard) result = { ...board, items: [...board.items, ...(board.step || result.step ? [] : result.items)] };
      const asked = result.items.length > 0;
      const lines: string[] = [];
      if (!asked && say.query && say.place) {
        // Nothing there, and something in another town.
        const elsewhere = await roxiSearch(executor, { userId: member?.userId ?? '', locale, t, scope: say.scope, query: say.query });
        if (elsewhere.items.length) { lines.push(words.search.none(say.query, result.place), words.search.elsewhere); result = elsewhere; }
      }
      // Animals have a name, not a description, and offers of work are few: when the words find nothing, all of them are shown.
      if (!result.items.length && say.query && say.scope !== 'mercadito') { result = await look(undefined); if (result.items.length && say.scope === 'work') lines.push(words.search.none(say.query, result.place)); }
      const href = `${onBoard ? '/hogar' : page}${say.scope === 'mercadito' && say.query ? `?q=${encodeURIComponent(say.query)}` : ''}`;
      if (!result.items.length) {
        return {
          ...nothing,
          // On WhatsApp she cannot tell them herself, so she does not offer it.
          lines: [say.scope === 'work' ? words.search.noWork : say.scope === 'animals' ? words.search.noAnimals : words.search.none(say.query, result.place), say.scope === 'animals' ? '' : web ? words.watch.offer : say.scope === 'work' ? '' : words.search.noneNext].filter(Boolean),
          chips: web && say.scope !== 'animals' ? [words.watch.yes] : [],
          links: [{ label: words.search.see, href, ...(web && say.scope !== 'animals' ? {} : { strong: true as const }) }, ...(say.scope === 'work' ? [guideLink('find_work', locale)] : [])],
        };
      }
      // What is only near is never handed over as what they asked for.
      for (const { from, to } of result.respelled ?? []) lines.push(words.search.respelled(from, to));
      if (result.step === 'any_price') lines.push(words.search.anyPrice(result.place));
      else if (result.step === 'closest') lines.push(words.search.closest(result.place));
      else if (!lines.includes(words.search.elsewhere)) lines.push(result.more ? words.search.found(result.items.length, result.place) : asked ? words.search.found(1, result.place) : words.search.foundAll(result.place));
      return { ...nothing, lines, found: result.items, links: [{ label: words.search.see, href }] };
    }
    case 'price': {
      const answer = await roxiPriceCheck(executor, { locale, query: say.query, place: say.place });
      const links = [guideLink('fair_price', locale)];
      return answer.enough ? { ...nothing, lines: [words.price.range(answer.low, answer.high, answer.found), words.price.middle(answer.median)], links } : { ...nothing, lines: [words.price.few], links };
    }
    case 'food': return answerFood(executor, say, who);
    case 'agenda': return answerAgenda(executor, say.day, who);
    case 'journey': case 'ask_journey': return answerJourney(executor, say, who);
    case 'expires': case 'ask_expires': case 'went': return answerDates(executor, say, who);
    case 'today': return answerToday(executor, say, who);
    case 'together': return answerTogether(executor, say, who);
    case 'turn': return answerTurn(executor, say, who);
    case 'bus': return answerBus(executor, say.said, who);
    case 'plans': return answerPlans(executor, say.country, who);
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
    // Their own ads: the only thing said with words that has to be looked up.
    case 'words': {
      const open = (await sellerListings(executor, member!.userId, locale)).filter(({ status }) => (OPEN_STATUSES as readonly string[]).includes(status));
      if (!open.length) return { ...nothing, lines: [words.mine.none], links: [{ label: words.search.mine, href: '/mercadito/mine' }] };
      return {
        ...nothing, lines: [words.mine.list],
        found: open.slice(0, ADS_SHOWN).map((item) => ({ title: item.title, detail: [formatLocalPrice(item.priceMinor, item.currencyCode, locale), item.placeName, t(`mercadito.status.${item.status}` as MessageKey)].join(' · '), url: `/mercadito/${item.id}/edit`, ...(item.coverMediaId ? { image: `/media/${item.coverMediaId}` } : {}) })),
        links: [{ label: words.search.mine, href: '/mercadito/mine', strong: true }],
      };
    }
    case 'ask_ad': case 'ad': case 'no_ad': return answerAd(executor, say, who);
    case 'ask_note': case 'note': return answerNote(executor, say, who);
    case 'book': return answerBook(executor, say, who);
    case 'ask_watch': return { ...nothing, lines: [words.watch.what] };
    case 'list': return answerList(executor, say, who);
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
    // The rest was answered with what she carries with her.
    default: return nothing;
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
    said.made,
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
