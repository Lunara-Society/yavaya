import 'server-only';
import { EXPIRY_RULES } from '@/config/business-rules';
import type { Locale } from '@/i18n/config';
import { createTranslator, type MessageKey, type Translator } from '@/i18n';
import type { Executor } from '@/server/db/client';
import { isDomainError } from '@/server/errors';
import { intlLocale } from '@/ui/mercadito/format';
import { addItem, cleanBody, deleteItem, forgetAfter, itemsAvailable, listItems, type ItemView } from '../items';
import { daysTo, nextNotice, noticesLeft } from '../expiry';
import { plain } from '../guides/listen';
import type { GuideId } from '../guides/library';
import type { Expires } from './dates';
import { calendarLink, guideLink, joinLinks, NOTHING, type Reply, type Who } from './reply';
import type { Say } from './talk';
import { capital } from './text';

/** Papers that run out, and what she says when they tell her how it went (docs/roxi/DATES.md). */
const [WEEK, MONTH, FROM_MONTHS] = [7, 30, 60];
const GUIDES: ReadonlyArray<readonly [GuideId, readonly string[]]> = [['papers_passport', ['pasaporte', 'passport']], ['papers_id', ['cedula', 'dpi', 'dui', 'dni', 'identidad', 'id']], ['papers_record', ['record', 'antecedentes', 'solvencia']]];
/** What the guides know about it: the price, and what to bring. */
export const guideOfPaper = (what: string): GuideId | null => { const said = plain(what).split(' '); return GUIDES.find(([, names]) => names.some((name) => said.includes(name)))?.[0] ?? null; };

type Paper = Required<Pick<Expires, 'what' | 'day'>> & Pick<Expires, 'many' | 'month'>;
/** "el 3 de marzo de 2027", or "en marzo de 2027" when that is all they said. */
export function onDay(t: Translator, { day, month }: Pick<Paper, 'day' | 'month'>, locale: Locale): string {
  const date = new Date(`${day}T00:00:00Z`).toLocaleDateString(intlLocale(locale), { timeZone: 'UTC', month: 'long', year: 'numeric', ...(month ? {} : { day: 'numeric' }) });
  return t(month ? 'dates.in_month' : 'dates.on_day', { date });
}
export const paperLine = (t: Translator, paper: Paper, locale: Locale, past = false): string => t(`dates.${past ? 'past' : 'kept'}_${paper.many ? 'many' : 'one'}`, { what: capital(paper.what), when: onDay(t, paper, locale) });
export const leftLine = (t: Translator, days: number): string => (days === 0 ? t('dates.left.today') : days === 1 ? t('dates.left.one') : days > FROM_MONTHS ? t('dates.left.months', { n: Math.round(days / MONTH) }) : t('dates.left.days', { n: days }));
/** "2 meses antes y una semana antes". */
export function beforeLine(t: Translator, notices: readonly number[], locale: Locale): string {
  const one = (days: number): string => {
    const [n, unit] = days % MONTH === 0 ? [days / MONTH, 'month'] as const : days % WEEK === 0 ? [days / WEEK, 'week'] as const : [days, 'day'] as const;
    return n === 1 ? t(`dates.before.${unit}`) : t(`dates.before.${unit}s`, { n });
  };
  return new Intl.ListFormat(intlLocale(locale), { type: 'conjunction' }).format(notices.map(one));
}
export const allNotices = (t: Translator, locale: Locale): string => beforeLine(t, EXPIRY_RULES.daysBefore.slice(0, EXPIRY_RULES.most), locale);
export const asPaper = (item: Pick<ItemView, 'title' | 'day' | 'many' | 'month'>): Paper => ({ what: item.title, day: item.day!, ...(item.many ? { many: true } : {}), ...(item.month ? { month: true } : {}) });

const LITTLE = new Set(['tu', 'tus', 'mi', 'mis', 'el', 'la', 'los', 'las', 'de', 'del', 'my', 'your', 'the']);
const named = (what: string): string[] => plain(what).split(' ').filter((word) => word && !LITTLE.has(word));
/** "La licencia" is "tu licencia de la moto", when it is the only licence there is. */
function theOne(items: readonly ItemView[], what: string): ItemView | null {
  const said = named(what);
  const like = items.filter((item) => { const has = named(item.title); return said.every((word) => has.includes(word)); });
  return like.find((item) => named(item.title).length === said.length) ?? (like.length === 1 ? like[0]! : null);
}

export async function answerDates(executor: Executor, say: Extract<Say, { do: 'expires' | 'ask_expires' | 'went' }>, { locale, member, now, timeZone, place }: Who): Promise<Reply> {
  const t = createTranslator(locale);
  if (say.do === 'went') {
    if (member) await forgetAfter(executor, member.userId);
    return { ...NOTHING, lines: [t(`dates.went.${say.how}`), t('dates.went.next')] };
  }
  if (say.do === 'ask_expires') return { ...NOTHING, lines: [say.again ? t('dates.say.again') : '', t('dates.say.day')].filter(Boolean) };
  const page = { label: t('dates.say.page'), href: '/roxi/memory#paper' };
  const guides = (what: string) => { const id = guideOfPaper(what); return id ? [guideLink(id, locale)] : []; };
  const keeps = member && itemsAvailable();
  const papers = keeps ? (await listItems(executor, member.userId, 'paper')).filter((item) => item.title && item.day) : [];
  const { order } = say;

  if (order.how === 'list') {
    if (!papers.length) return { ...NOTHING, lines: [t('dates.say.none')] };
    const sorted = [...papers].sort((a, b) => a.day!.localeCompare(b.day!));
    return { ...NOTHING, lines: [t('dates.say.all'), ...sorted.map((item) => paperLine(t, asPaper(item), locale, daysTo(item.day!, now, timeZone) < 0))], links: [{ ...page, strong: true }] };
  }
  if (order.how === 'when') {
    const known = theOne(papers, order.what);
    if (!known) return { ...NOTHING, lines: [t('dates.say.unknown')] };
    const days = daysTo(known.day!, now, timeZone);
    return { ...NOTHING, lines: [paperLine(t, asPaper(known), locale, days < 0), ...(days < 0 ? [] : [leftLine(t, days)])], links: [...guides(known.title), page] };
  }

  const paper: Paper = { what: order.what, day: order.day!, ...(order.many ? { many: true } : {}), ...(order.month ? { month: true } : {}) };
  const days = daysTo(paper.day, now, timeZone);
  if (days < 0) return { ...NOTHING, lines: [paperLine(t, paper, locale, true)], links: guides(paper.what) };
  const notices = noticesLeft(paper.day, now, timeZone);
  const line = paperLine(t, paper, locale);
  const first = nextNotice(paper.day, now, timeZone);
  const calendar = first ? [{ label: t('dates.say.calendar'), href: calendarLink(line, first, timeZone, { do: 'remind', title: line, day: paper.day, hour: '', repeat: 'none', sure: true }), strong: true as const }] : [];
  if (!keeps) return { ...NOTHING, lines: [line, leftLine(t, days), t('dates.say.account')], links: [...calendar, ...(place === 'web' && !member ? joinLinks(locale).map(({ label, href }) => ({ label, href })) : [])] };
  if (!say.sure) return { ...NOTHING, lines: [line, ...(notices.length ? [t('dates.say.sure', { before: beforeLine(t, notices, locale) })] : [leftLine(t, days), t('dates.say.keep')])], chips: [t('dates.say.yes'), t('dates.say.no')] };
  try {
    // Renewed: the new date takes the place of the old one.
    const before = papers.find((item) => named(item.title).join(' ') === named(paper.what).join(' '));
    if (before) await deleteItem(executor, member.userId, before.id);
    await addItem(executor, member.userId, { kind: 'paper', body: cleanBody({ title: paper.what, many: paper.many, month: paper.month, by: 'roxi' }), day: paper.day }, now);
    return { ...NOTHING, lines: [notices.length ? t('dates.say.saved', { before: beforeLine(t, notices, locale) }) : t('dates.say.saved_quiet')], alert: true, links: [...guides(paper.what), page] };
  } catch (error) {
    if (!isDomainError(error) || !error.expose) throw error;
    return { ...NOTHING, lines: [t(error.messageKey as MessageKey)], links: [page] };
  }
}
