import 'server-only';
import { writingWords } from '@/i18n/writing';
import { intlLocale } from '@/ui/mercadito/format';
import { memberDay } from '@/ui/roxi/member-time';
import type { Executor } from '@/server/db/client';
import { itemsAvailable, listItems, type ItemView } from '../items';
import { memberClock } from '../world';
import type { AgendaDay } from './agenda';
import { greetingWords } from '@/i18n/greeting';
import { startAt } from '@/ui/greeting/link';
import { birthdayOf } from './greet';
import { joinLinks, NOTHING, type Reply, type Who } from './reply-known';
import { createTranslator } from '@/i18n';
import { TURN_PAGE } from '@/server/domains/turns/base';
import { turnsOf } from '@/server/domains/turns/customer';

const SHOWN = 6;
const DAY = 86_400_000;

/** What they have on a day, with its hour. What is private is counted and not said: somebody may be looking at the same screen. */
export async function answerAgenda(executor: Executor, day: AgendaDay, { locale, member, now, place }: Who): Promise<Reply> {
  const { agenda, memory } = writingWords(locale);
  if (place !== 'web') return { ...NOTHING, lines: [memory.here] };
  if (!member || !itemsAvailable()) return { ...NOTHING, lines: [memory.account], links: joinLinks(locale) };
  const { today, timeZone } = await memberClock(executor, member.userId, now);
  const coming = (await listItems(executor, member.userId, 'reminder', { withPrivate: true })).filter((item): item is ItemView & { dueAt: Date } => !item.done && item.dueAt !== null && item.dueAt > now).sort((a, b) => a.dueAt.getTime() - b.dueAt.getTime());
  const wanted = day === 'all' ? null : day === 'today' ? today : memberDay(new Date(now.getTime() + DAY), timeZone);
  const that = coming.filter(({ dueAt }) => wanted === null || memberDay(dueAt, timeZone) === wanted);
  const [open, hidden] = [that.filter((item) => !item.private && item.title), that.filter((item) => item.private).length];
  const write = (at: Date, how: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(intlLocale(locale), { timeZone, ...how }).format(at);
  const hour = (at: Date) => write(at, { hour: 'numeric', minute: '2-digit', hour12: true });
  const row = (item: { title: string; dueAt: Date }, dated: boolean) => ({ label: item.title, amount: dated ? `${write(item.dueAt, { weekday: 'short', day: 'numeric', month: 'short' })}, ${hour(item.dueAt)}` : hour(item.dueAt) });
  // On somebody's birthday, the video with their name (docs/roxi/GREETING.md).
  const born = day === 'today' ? open.map(({ title }) => birthdayOf(title)).find((name) => name !== null) : undefined;
  const links = [...(born !== undefined && born !== null ? [{ label: greetingWords(locale).chat.today(born), href: startAt('birthday', born), strong: true as const }] : []), { label: memory.page, href: '/roxi/memory' }];
  // The turns that they took somewhere are of their day too (docs/TURNS.md).
  const turns = (await turnsOf(executor, member.userId, now)).filter(({ startsAt }) => wanted === null || memberDay(startsAt, timeZone) === wanted);
  if (turns.length) links.push({ label: createTranslator(locale)('turns.say.theirs_open'), href: `${TURN_PAGE}#mios` });
  const small = hidden ? { small: memory.private(hidden) } : {};
  const all = [...open.map((item) => ({ at: item.dueAt, ...row(item, day === 'all') })), ...turns.map((one) => ({ at: one.startsAt, ...row({ title: `${one.service} · ${one.shop.name}`, dueAt: one.startsAt }, day === 'all') }))].sort((a, b) => a.at.getTime() - b.at.getTime());
  if (all.length) return { ...NOTHING, lines: [agenda[day]], rows: all.slice(0, SHOWN).map(({ label, amount }) => ({ label, amount })), ...small, links };
  // A free day is good news, and what comes after it is worth knowing.
  const next = coming.find((item) => !item.private && item.title);
  return { ...NOTHING, lines: [agenda.none[day], next ? agenda.next : agenda.how], ...(next ? { rows: [row(next, true)] } : {}), ...small, links };
}
