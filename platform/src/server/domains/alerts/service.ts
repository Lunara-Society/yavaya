import 'server-only';
import { and, asc, count, eq, inArray, isNotNull, isNull, ne, sql } from 'drizzle-orm';
import { ALERT_RULES, NEAR_RULES } from '@/config/business-rules';
import { serverEnv } from '@/config/env';
import { createTranslator, type MessageKey } from '@/i18n';
import { isLocale, type Locale } from '@/i18n/config';
import type { Database, Executor } from '@/server/db/client';
import { notificationPreferences, notifications, pushIdentity, pushSubscriptions, sessions, users } from '@/server/db/schema';
import { daysTo } from '@/server/domains/roxi/expiry';
import { putOff, spoken } from '@/server/domains/roxi/items';
import { leftLine, paperLine } from '@/server/domains/roxi/writing/reply-dates';
import { memberClock } from '@/server/domains/roxi/world';
import { seal, unsealAny, usableKey } from '@/server/security/sealed-text';
import { siteUrl } from '@/server/seo';
import { intlLocale } from '@/ui/mercadito/format';
import { isPhone, markOf, newKeys, ring, type How, type Keys, type Phone } from './web-push';

/**
 * A member's telephone rings when something of theirs happens (docs/ALERTS.md): the reminder they asked Roxi for, somebody
 * who answered, the refrigerator they were waiting for. Only on the telephones where they said yes, only while they do not
 * sign out there, and each notice once.
 *
 * Nothing new is decided here: it is the same notices of /notifications (notifications/service.ts), and what a member
 * switched off there does not ring either. A reminder's own words travel sealed from here to that telephone; what is
 * private says only that there is something, because a telephone on a table is read by whoever passes.
 */
const [PHONE, IDENTITY] = ['alerts.phone', 'alerts.identity'];
const HOUR_S = 3600;
const ONE = 1;

/** The scheduler may run without the web application's secrets (docs/DEPLOYMENT.md): then it rings nothing, and the web server does. */
const secrets = (): readonly [ReturnType<typeof usableKey>, ReturnType<typeof usableKey>] => {
  try { const env = serverEnv(); return [usableKey(env.ROXI_KEY), usableKey(env.ROXI_KEY_PREVIOUS)]; } catch { return [null, null]; }
};
export const alertsAvailable = (): boolean => secrets()[0] !== null;

/** Our keys: made here once, by whoever comes first. */
async function identity(executor: Executor): Promise<Keys | null> {
  const [current] = secrets();
  if (!current) return null;
  const read = async (): Promise<Keys | null> => {
    const [row] = await executor.select().from(pushIdentity).where(eq(pushIdentity.id, ONE)).limit(1);
    return row ? { publicKey: row.publicKey, privateKey: unsealAny([...secrets()], IDENTITY, row.privateSealed) } : null;
  };
  const known = await read();
  if (known) return known;
  const made = newKeys();
  await executor.insert(pushIdentity).values({ id: ONE, publicKey: made.publicKey, privateSealed: seal(current, IDENTITY, made.privateKey) }).onConflictDoNothing();
  return read();
}
/** What a browser needs to let us ring it, or null where it cannot be offered. */
export const publicKey = async (executor: Executor): Promise<string | null> => (await identity(executor))?.publicKey ?? null;

type Owner = { userId: string; sessionId: string };

/** They said yes on this telephone. It rings at once, so that they see how it will be. */
export async function savePhone(executor: Executor, { userId, sessionId }: Owner, phone: unknown, locale: Locale, { quiet = false, call }: { quiet?: boolean; call?: typeof fetch } = {}): Promise<'rang' | 'saved' | 'refused'> {
  const [current] = secrets();
  const keys = await identity(executor);
  if (!current || !keys || !isPhone(phone)) return 'refused';
  const { endpoint, p256dh, auth } = phone;
  const row = { userId, sessionId, addressSealed: seal(current, PHONE, JSON.stringify({ endpoint, p256dh, auth })), failures: 0 };
  await executor.insert(pushSubscriptions).values({ ...row, endpointHash: markOf(endpoint) }).onConflictDoUpdate({ target: pushSubscriptions.endpointHash, set: { ...row, createdAt: new Date() } });
  const all = await executor.select({ id: pushSubscriptions.id }).from(pushSubscriptions).where(eq(pushSubscriptions.userId, userId)).orderBy(asc(pushSubscriptions.createdAt));
  const extra = all.slice(0, Math.max(0, all.length - ALERT_RULES.phones)).map(({ id }) => id);
  if (extra.length) await executor.delete(pushSubscriptions).where(inArray(pushSubscriptions.id, extra));
  if (quiet) return 'saved';
  const t = createTranslator(locale);
  const rang = await ring({ endpoint, p256dh, auth }, JSON.stringify({ title: t('alerts.first.title'), body: t('alerts.first.body'), url: '/roxi/chat', tag: 'first' }), keys, siteUrl(), { keepFor: HOUR_S, now: true }, call);
  return rang === 'rang' ? 'rang' : 'saved';
}

/** Does this telephone ring for them? One that rang for somebody else who used it before no longer does: this is not their session. */
export async function ringsHere(executor: Executor, userId: string, endpoint: string): Promise<boolean> {
  const mark = markOf(endpoint);
  await executor.delete(pushSubscriptions).where(and(eq(pushSubscriptions.endpointHash, mark), ne(pushSubscriptions.userId, userId)));
  const [row] = await executor.select({ id: pushSubscriptions.id }).from(pushSubscriptions).where(eq(pushSubscriptions.endpointHash, mark)).limit(1);
  return Boolean(row);
}

export async function forgetPhone(executor: Executor, userId: string, endpoint: string): Promise<void> {
  await executor.delete(pushSubscriptions).where(and(eq(pushSubscriptions.endpointHash, markOf(endpoint)), eq(pushSubscriptions.userId, userId)));
}
export async function phonesOf(executor: Executor, userId: string): Promise<number> {
  const [row] = await executor.select({ n: count() }).from(pushSubscriptions).where(eq(pushSubscriptions.userId, userId));
  return Number(row?.n ?? 0);
}

/** "En 10 minutos", or "Listo", pressed on the notice itself. */
export async function answerAlert(executor: Executor, userId: string, id: string, what: 'later' | 'done'): Promise<boolean> {
  const [row] = await executor.update(notifications).set({ readAt: new Date() }).where(and(eq(notifications.id, id), eq(notifications.userId, userId))).returning({ type: notifications.type, params: notifications.params });
  if (!row) return false;
  return what === 'done' || (row.type === 'roxi.reminder' && typeof row.params.item === 'string' && putOff(executor, userId, row.params.item, ALERT_RULES.laterMinutes));
}

// What rings ----------------------------------------------------------------------
type Notice = typeof notifications.$inferSelect;
type Rings = { title: string; body: string; url: string; tag: string; silent?: true; at?: number; actions?: Array<{ action: string; title: string }>; id?: string };

const REMINDER = 'roxi.reminder';
/** What somebody asked for at that hour, or waits for: it sounds at night too. */
const AWAITED: readonly string[] = [REMINDER, 'sunrise', 'go', 'company', 'near', 'turns.soon', 'turns.morning', 'turns.cancelled'];
/** A journey that begins is good to know, and wakes nobody up. */
const CALM: readonly string[] = ['near.started', 'near.joined', 'near.ended'];
/** What may be answered on the notice itself, without opening anything (near/service.ts). `help` opens the page, where the telephones are. */
const ANSWERS: Readonly<Record<string, ReadonlyArray<readonly [action: string, label: MessageKey]>>> = { 'near.ask': [['arrived', 'near.act.arrived'], ['more', 'near.act.more']], 'near.shaken': [['well', 'near.act.well'], ['help', 'near.act.help']] };
const awaited = (notice: Notice): boolean => (!CALM.includes(notice.type) && AWAITED.some((kind) => notice.type === kind || notice.type.startsWith(`${kind}.`))) || notice.category === 'account';
/** Being alone is nobody else's business. */
const DISCREET: readonly string[] = ['company'];

async function said(executor: Executor, notice: Notice, locale: Locale, clock: { timeZone: string; night: boolean }): Promise<Rings> {
  const t = createTranslator(locale);
  const base = { url: `/notifications/open/${notice.id}`, tag: notice.id, id: notice.id, at: notice.createdAt.getTime(), ...(clock.night && !awaited(notice) ? { silent: true as const } : {}) };
  if (notice.type === REMINDER && typeof notice.params.item === 'string') {
    const reminder = await spoken(executor, notice.userId, notice.params.item);
    const actions = [{ action: 'done', title: t('alerts.done') }, { action: 'later', title: t('alerts.later', { minutes: ALERT_RULES.laterMinutes }) }];
    const hour = notice.createdAt.toLocaleTimeString(intlLocale(locale), { timeZone: clock.timeZone, hour: 'numeric', minute: '2-digit', hour12: true });
    if (reminder?.title && !reminder.private) return { ...base, title: reminder.title, body: t('alerts.reminder', { hour }), actions };
    return { ...base, title: t('roxi.notify.reminder'), body: t('alerts.private'), actions };
  }
  if (notice.type === 'roxi.paper' && typeof notice.params.item === 'string') {
    const paper = await spoken(executor, notice.userId, notice.params.item);
    if (paper?.title && paper.day && !paper.private) return { ...base, title: paperLine(t, { what: paper.title, day: paper.day, ...(paper.many ? { many: true } : {}), ...(paper.month ? { month: true } : {}) }, locale), body: leftLine(t, Math.max(0, daysTo(paper.day, notice.createdAt, clock.timeZone))) };
  }
  if (notice.type === 'roxi.after' && typeof notice.params.item === 'string') {
    const what = await spoken(executor, notice.userId, notice.params.item);
    if (what?.title && !what.private) return { ...base, title: t('dates.notify.after'), body: `«${what.title}»` };
  }
  if (DISCREET.some((kind) => notice.type.startsWith(`${kind}.`))) return { ...base, title: t('alerts.discreet'), body: t('alerts.private') };
  const answers = ANSWERS[notice.type]?.map(([action, label]) => ({ action, title: t(label, { minutes: NEAR_RULES.moreMinutes }) }));
  return { ...base, title: t(notice.titleKey as MessageKey, notice.params), body: notice.bodyKey ? t(notice.bodyKey as MessageKey, notice.params) : '', ...(answers ? { actions: answers } : {}) };
}

/** Rings what is waiting. Safe from two servers at once: whoever takes a notice is the only one that says it. */
export async function ringWaiting(database: Database, now = new Date(), call?: typeof fetch): Promise<{ rang: number; members: number }> {
  if (!alertsAvailable()) return { rang: 0, members: 0 };
  // Whoever signed out on a telephone is not told anything more there.
  await database.delete(pushSubscriptions).where(inArray(pushSubscriptions.sessionId, database.select({ id: sessions.id }).from(sessions).where(isNotNull(sessions.revokedAt))));
  const since = new Date(now.getTime() - ALERT_RULES.lateHours * HOUR_S * 1000);
  const taken = await database
    .update(notifications)
    .set({ pushedAt: now })
    .where(and(
      isNull(notifications.pushedAt),
      sql`${notifications.id} in (
        select n.id from ${notifications} n
        where n.pushed_at is null and n.read_at is null and n.created_at > ${since.toISOString()}::timestamptz
          and exists (select 1 from ${pushSubscriptions} s where s.user_id = n.user_id and s.created_at <= n.created_at)
        order by n.created_at limit 300 for update skip locked)`,
    ))
    .returning();
  if (!taken.length) return { rang: 0, members: 0 };
  const keys = (await identity(database))!;
  const ids = [...new Set(taken.map(({ userId }) => userId))];
  const [phones, people, off] = await Promise.all([
    database.select().from(pushSubscriptions).where(inArray(pushSubscriptions.userId, ids)),
    database.select({ id: users.id, locale: users.locale }).from(users).where(inArray(users.id, ids)),
    database.select({ userId: notificationPreferences.userId, category: notificationPreferences.category }).from(notificationPreferences).where(and(inArray(notificationPreferences.userId, ids), eq(notificationPreferences.channel, 'push'), eq(notificationPreferences.enabled, false))),
  ]);
  let rang = 0;
  for (const { id: userId, locale: speaks } of people) {
    const locale = isLocale(speaks) ? speaks : 'es';
    const { timeZone } = await memberClock(database, userId, now);
    const hour = Number(now.toLocaleTimeString('en-GB', { timeZone, hour: '2-digit' }).slice(0, 2));
    const night = hour >= ALERT_RULES.quiet.from || hour < ALERT_RULES.quiet.to;
    const theirs = taken.filter((notice) => notice.userId === userId && !off.some((one) => one.userId === userId && one.category === notice.category)).sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
    // A reminder is always said by itself.
    const alone = theirs.filter((notice, i) => notice.type === REMINDER || theirs.length <= ALERT_RULES.atOnce || i === theirs.length - 1);
    const rest = theirs.length - alone.length;
    const messages: Array<{ rings: Rings; how: How; created: Date; notice?: string }> = [];
    /** What the browsers' service could not take now: said again in a moment, unless some telephone already said it. */
    const [again, heard] = [new Set<string>(), new Set<string>()];
    if (rest > 0) messages.push({ rings: { title: createTranslator(locale)('alerts.more', { count: rest }), body: '', url: '/notifications', tag: 'more', silent: true }, how: { keepFor: ALERT_RULES.keepHours.rest * HOUR_S, now: false }, created: now });
    for (const notice of alone) {
      const waited = awaited(notice);
      messages.push({ rings: await said(database, notice, locale, { timeZone, night }), how: { keepFor: (waited ? ALERT_RULES.keepHours.now : ALERT_RULES.keepHours.rest) * HOUR_S, now: waited }, created: notice.createdAt, notice: notice.id });
    }
    for (const row of phones.filter((phone) => phone.userId === userId)) {
      let phone: Phone;
      try { phone = JSON.parse(unsealAny([...secrets()], PHONE, row.addressSealed)) as Phone; } catch { continue; }
      for (const { rings, how, created, notice } of messages) {
        if (created < row.createdAt) continue;
        const answer = await ring(phone, JSON.stringify(rings), keys, siteUrl(), how, call);
        if (answer === 'rang') { rang += 1; if (notice) heard.add(notice); }
        if (answer === 'later' && notice && now.getTime() - created.getTime() < ALERT_RULES.retryMinutes * 60_000) { again.add(notice); continue; }
        if (answer === 'gone' || (answer === 'later' && row.failures + 1 >= ALERT_RULES.failures)) { await database.delete(pushSubscriptions).where(eq(pushSubscriptions.id, row.id)); break; }
        await database.update(pushSubscriptions).set(answer === 'rang' ? { failures: 0, lastRangAt: now } : { failures: row.failures + 1 }).where(eq(pushSubscriptions.id, row.id));
      }
    }
    const untold = [...again].filter((id) => !heard.has(id));
    if (untold.length) await database.update(notifications).set({ pushedAt: null }).where(inArray(notifications.id, untold));
  }
  return { rang, members: people.length };
}
