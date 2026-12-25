import 'server-only';
import { instantToWallTime } from '@/server/time/zoned';
import { and, asc, eq, inArray, isNull, lte, sql } from 'drizzle-orm';
import type { Executor } from '@/server/db/client';
import { roxiItems } from '@/server/db/schema';
import { serverEnv } from '@/config/env';
import { ROXI_MEMORY_RULES, ROXI_PLANS } from '@/config/business-rules';
import { DomainError, errors } from '@/server/errors';
import { seal, unsealAny, usableKey } from '@/server/security/sealed-text';
import { notify } from '@/server/domains/notifications/service';
import { currentPlan } from './credits';
import { neverKept, SENSITIVE_TOPICS, topicOf, TOPICS, type Topic } from './never-keep';

/**
 * What a member asks Roxi to keep: goals (skill 1), the day's tasks (3),
 * reminders (5), good moments (7) and things to remember about them (5).
 *
 * The member's own words are sealed at rest with ROXI_KEY; only what
 * scheduling needs is in clear. Every item is visible, editable and
 * deletable on /roxi/memory. Roxi saves one after asking, or without asking
 * when the member gave her that permission (memory.ts); the panel shows each
 * save as it happens. Some things are never kept at all (never-keep.ts), and
 * private ones are left out of every list that does not ask for them.
 *
 * A reminder's notification never carries its text (notifications are not
 * sealed): it says "you have a reminder" and opens the page.
 */

/*
 * goal (1), reminder (5, and promises: 24), task (3), moment (7), fact (5, 35),
 * watch (price memory, 26), mission (a goal with steps and a budget, 42),
 * capsule (a message to oneself that opens on a date, 32), milestone (Mi camino, 19).
 */
export const ITEM_KINDS = ['goal', 'reminder', 'task', 'moment', 'fact', 'watch', 'mission', 'capsule', 'milestone'] as const;
export type ItemKind = (typeof ITEM_KINDS)[number];
/** How often a reminder comes back. `h8` is every eight hours. */
export const REPEATS = ['none', 'h4', 'h6', 'h8', 'h12', 'daily', 'weekdays', 'weekly', 'monthly', 'yearly'] as const;
export type Repeat = (typeof REPEATS)[number];
const HOURS_APART: Partial<Record<Repeat, number>> = { h4: 4, h6: 6, h8: 8, h12: 12 };
const [SATURDAY, SUNDAY] = [6, 0];

/** Upper bounds that are about storage, not plans: a day's checklist, a journal, a list of facts. */
const CAPS = { task: 30, moment: 1_000, fact: ROXI_MEMORY_RULES.facts, milestone: 500 } as const;
const MAX_STEPS = 20;
const PURPOSE = 'roxi.items';

export type ItemBody = {
  title: string;
  detail?: string;
  /** A goal's target amount (whatever the member counts in: córdobas, dollars). */
  target?: number;
  /** A goal's progress so far, in the same unit. */
  progress?: number;
  /** What Roxi can do when the reminder comes ("search where to buy dog food"). */
  action?: string;
  /** A mission's steps, in order. */
  steps?: Array<{ text: string; done: boolean }>;
  /** A watch: where to look and for what. */
  district?: 'mercadito' | 'work';
  query?: string;
  /** A watch: the highest price that counts, in `currency` (Mercadito only). */
  maxPrice?: number;
  currency?: string;
  /** A watch: the place code to look under (a town includes its villages), and its name as shown. */
  placeCode?: string;
  placeName?: string;
  /** A milestone: where it came from — the member's own words, never inferred. */
  source?: 'member';
  /** A fact: what it is about. */
  topic?: Topic;
  /** Who wrote it down: Roxi, from what the member told her, or the member on the page. Absent on what was kept before this was noted. */
  by?: 'roxi' | 'member';
};

/** `sealedUntil`: a time capsule that has not opened yet. Its words are not shown, to Roxi or on the page. */
export type ItemView = ItemBody & { id: string; kind: ItemKind; dueAt: Date | null; repeat: Repeat; day: string | null; done: boolean; createdAt: Date; sealedUntil: Date | null; private: boolean };

function keys(): { current: string | null; previous: string | null } {
  const env = serverEnv();
  return { current: usableKey(env.ROXI_KEY), previous: usableKey(env.ROXI_KEY_PREVIOUS) };
}

/** Whether Roxi can keep anything: without a key nothing personal is stored at all. */
export function itemsAvailable(): boolean {
  return keys().current !== null;
}

function sealBody(body: ItemBody): string {
  const key = keys().current;
  if (!key) throw new DomainError('integration_unconfigured', 'roxi.memory.error.unavailable');
  return seal(key, PURPOSE, JSON.stringify(body));
}

function openBody(sealed: string): ItemBody {
  const { current, previous } = keys();
  try {
    const parsed = JSON.parse(unsealAny([current, previous], PURPOSE, sealed)) as ItemBody;
    return typeof parsed.title === 'string' ? parsed : { title: '' };
  } catch {
    return { title: '' };
  }
}

const clean = (text: unknown, max: number) => (typeof text === 'string' ? text.replace(/\s+/g, ' ').trim().slice(0, max) : '');
const amount = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) && value >= 0 && value < 1e12 ? Math.round(value * 100) / 100 : undefined);

export function cleanBody(input: Partial<Record<keyof ItemBody, unknown>>): ItemBody {
  const title = clean(input.title, 160);
  if (!title) throw errors.validation('roxi.memory.error.title');
  const body: ItemBody = { title };
  const detail = clean(input.detail, 600);
  if (detail) body.detail = detail;
  const target = amount(input.target);
  if (target !== undefined) body.target = target;
  const progress = amount(input.progress);
  if (progress !== undefined) body.progress = progress;
  const action = clean(input.action, 200);
  if (action) body.action = action;
  if (Array.isArray(input.steps)) {
    const steps = (input.steps as unknown[])
      .map((step) => (typeof step === 'string' ? { text: clean(step, 160), done: false } : step && typeof step === 'object' ? { text: clean((step as { text?: unknown }).text, 160), done: (step as { done?: unknown }).done === true } : null))
      .filter((step): step is { text: string; done: boolean } => !!step && step.text.length > 0)
      .slice(0, MAX_STEPS);
    if (steps.length > 0) body.steps = steps;
  }
  if (input.district === 'mercadito' || input.district === 'work') body.district = input.district;
  const query = clean(input.query, 80);
  if (query) body.query = query;
  const maxPrice = amount(input.maxPrice);
  if (maxPrice !== undefined && maxPrice > 0) body.maxPrice = maxPrice;
  const currency = clean(input.currency, 3).toUpperCase();
  if (/^[A-Z]{3}$/.test(currency)) body.currency = currency;
  const placeCode = clean(input.placeCode, 80);
  if (/^[a-z]{2}(\.[a-z0-9_-]+)*$/.test(placeCode)) body.placeCode = placeCode;
  const placeName = clean(input.placeName, 120);
  if (placeName) body.placeName = placeName;
  if (input.source === 'member') body.source = 'member';
  if ((TOPICS as readonly unknown[]).includes(input.topic)) body.topic = input.topic as Topic;
  if (input.by === 'roxi' || input.by === 'member') body.by = input.by;
  return body;
}

function toView(row: typeof roxiItems.$inferSelect, now = new Date()): ItemView {
  const sealedUntil = row.kind === 'capsule' && row.doneAt === null && row.dueAt && row.dueAt > now ? row.dueAt : null;
  return {
    ...(sealedUntil ? { title: '' } : openBody(row.bodySealed)),
    sealedUntil,
    id: row.id,
    kind: row.kind as ItemKind,
    dueAt: row.dueAt,
    repeat: (REPEATS as readonly string[]).includes(row.repeat) ? (row.repeat as Repeat) : 'none',
    day: row.day,
    done: row.doneAt !== null,
    createdAt: row.createdAt,
    private: row.private,
  };
}

/**
 * What Roxi keeps for this member. Private things are left out unless the
 * caller asks for them, so a new page that lists items cannot show one by
 * forgetting to check; who asks must have checked the lock (memory.ts).
 */
export async function listItems(executor: Executor, userId: string, kind?: ItemKind, options: { withPrivate?: boolean } = {}): Promise<ItemView[]> {
  const rows = await executor
    .select()
    .from(roxiItems)
    .where(and(eq(roxiItems.userId, userId), kind ? eq(roxiItems.kind, kind) : undefined, options.withPrivate ? undefined : eq(roxiItems.private, false)))
    .orderBy(asc(roxiItems.doneAt), asc(roxiItems.dueAt), asc(roxiItems.createdAt))
    .limit(2_500);
  return rows.map((row) => toView(row));
}

/** How many private things there are: a number may be shown when what they say may not. */
export async function privateCount(executor: Executor, userId: string): Promise<number> {
  const [row] = await executor.select({ n: sql<number>`count(*)::int` }).from(roxiItems).where(and(eq(roxiItems.userId, userId), eq(roxiItems.private, true)));
  return Number(row?.n ?? 0);
}

/** Refuses what is never kept, with the reason that helps the member. */
function refuseNeverKept(body: ItemBody): void {
  const why = neverKept([body.title, body.detail, body.action, ...(body.steps ?? []).map((step) => step.text)].filter(Boolean).join('\n'));
  if (why) throw errors.validation(`roxi.memory.error.never_${why}`);
}

async function activeCount(executor: Executor, userId: string, kind: ItemKind, day?: string): Promise<number> {
  const [row] = await executor
    .select({ n: sql<number>`count(*)::int` })
    .from(roxiItems)
    .where(and(eq(roxiItems.userId, userId), eq(roxiItems.kind, kind), kind === 'moment' || kind === 'fact' || kind === 'milestone' ? undefined : isNull(roxiItems.doneAt), day ? eq(roxiItems.day, day) : undefined));
  return Number(row?.n ?? 0);
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;

export type NewItem = { kind: ItemKind; body: ItemBody; dueAt?: Date | null; repeat?: Repeat; day?: string | null; private?: boolean };

/** Saves one item, within what the member's plan allows. */
export async function addItem(executor: Executor, userId: string, item: NewItem): Promise<ItemView> {
  if (!(ITEM_KINDS as readonly string[]).includes(item.kind)) throw errors.validation('roxi.memory.error.kind');
  refuseNeverKept(item.body);
  const topic = item.kind === 'fact' ? topicOf(`${item.body.title}. ${item.body.detail ?? ''}`, item.body.topic) : undefined;
  const sensitive = topic !== undefined && SENSITIVE_TOPICS.includes(topic);
  const plan = ROXI_PLANS[(await currentPlan(executor, userId)).plan];
  const repeat = item.repeat ?? 'none';
  if (item.kind === 'goal' && (await activeCount(executor, userId, 'goal')) >= plan.goals) throw errors.conflict(plan.goals === 1 ? 'roxi.memory.error.goals_one' : 'roxi.memory.error.goals', { limit: plan.goals });
  if (item.kind === 'reminder') {
    if (!item.dueAt || Number.isNaN(item.dueAt.getTime())) throw errors.validation('roxi.memory.error.when');
    if (repeat !== 'none' && !plan.recurringReminders) throw errors.conflict('roxi.memory.error.repeat');
    if ((await activeCount(executor, userId, 'reminder')) >= plan.reminders) throw errors.conflict('roxi.memory.error.reminders', { limit: plan.reminders });
  }
  if (item.kind === 'task') {
    if (!item.day || !DAY.test(item.day)) throw errors.validation('roxi.memory.error.day');
    if ((await activeCount(executor, userId, 'task', item.day)) >= CAPS.task) throw errors.conflict('roxi.memory.error.tasks', { limit: CAPS.task });
  }
  if ((item.kind === 'moment' || item.kind === 'fact' || item.kind === 'milestone') && (await activeCount(executor, userId, item.kind)) >= CAPS[item.kind]) {
    throw errors.conflict(`roxi.memory.error.${item.kind}s`, { limit: CAPS[item.kind] });
  }
  if (item.kind === 'milestone' && (!item.day || !DAY.test(item.day))) throw errors.validation('roxi.memory.error.day');
  if (item.kind === 'watch') {
    if (!item.body.query && !item.body.maxPrice) throw errors.validation('roxi.memory.error.watch');
    if ((await activeCount(executor, userId, 'watch')) >= plan.watches) throw errors.conflict('roxi.memory.error.watches', { limit: plan.watches });
  }
  if (item.kind === 'mission') {
    if (plan.missions === 0) throw errors.conflict('roxi.memory.error.needs_pro');
    if ((await activeCount(executor, userId, 'mission')) >= plan.missions) throw errors.conflict('roxi.memory.error.missions', { limit: plan.missions });
  }
  if (item.kind === 'capsule') {
    if (plan.capsules === 0) throw errors.conflict('roxi.memory.error.needs_pro');
    if (!item.dueAt || Number.isNaN(item.dueAt.getTime()) || item.dueAt.getTime() < Date.now() + 86_400_000) throw errors.validation('roxi.memory.error.capsule_when');
    if ((await activeCount(executor, userId, 'capsule')) >= plan.capsules) throw errors.conflict('roxi.memory.error.capsules', { limit: plan.capsules });
  }
  const [row] = await executor
    .insert(roxiItems)
    .values({
      userId,
      kind: item.kind,
      bodySealed: sealBody(topic ? { ...item.body, topic } : item.body),
      private: sensitive || item.private === true,
      dueAt: item.kind === 'reminder' || item.kind === 'capsule' ? item.dueAt! : null,
      repeat: item.kind === 'reminder' ? repeat : 'none',
      day: item.kind === 'task' || item.kind === 'milestone' ? item.day! : null,
      // A watch starts looking from now: what was already there is not news.
      notifiedAt: item.kind === 'watch' ? new Date() : null,
    })
    .returning();
  return toView(row!);
}

async function owned(executor: Executor, userId: string, id: string) {
  if (!/^[0-9a-f-]{36}$/.test(id)) throw errors.notFound('roxi_item');
  const [row] = await executor.select().from(roxiItems).where(and(eq(roxiItems.id, id), eq(roxiItems.userId, userId))).limit(1);
  if (!row) throw errors.notFound('roxi_item');
  return row;
}

export async function updateItem(
  executor: Executor,
  userId: string,
  id: string,
  change: { body?: Partial<Record<keyof ItemBody, unknown>>; done?: boolean; dueAt?: Date | null; step?: { index: number; done: boolean }; snoozeHours?: number; private?: boolean },
  options: { privateOpen?: boolean } = {},
): Promise<ItemView> {
  const row = await owned(executor, userId, id);
  if (row.private && !options.privateOpen) throw errors.conflict('roxi.memory.error.locked');
  // A sealed capsule cannot be read or rewritten before it opens; it can only be deleted.
  if (row.kind === 'capsule' && row.doneAt === null && row.dueAt && row.dueAt > new Date() && (change.body || change.step)) throw errors.conflict('roxi.memory.error.capsule_sealed');
  const given = change.body ? Object.fromEntries(Object.entries(change.body).filter(([, value]) => value !== undefined)) : null;
  let body = given && Object.keys(given).length > 0 ? cleanBody({ ...openBody(row.bodySealed), ...given }) : null;
  if (change.step && row.kind === 'mission') {
    const current = body ?? openBody(row.bodySealed);
    const steps = (current.steps ?? []).map((step, index) => (index === change.step!.index ? { ...step, done: change.step!.done } : step));
    body = { ...current, steps };
  }
  // A promise or reminder put off: the same reminder, later (24: every commitment is snoozable).
  if (change.snoozeHours && row.kind === 'reminder') {
    const hours = Math.min(Math.max(Math.round(change.snoozeHours), 1), 24 * 14);
    change = { ...change, dueAt: new Date(Math.max(Date.now(), row.dueAt?.getTime() ?? 0) + hours * 3_600_000), done: false };
  }
  if (body && change.body) refuseNeverKept(body);
  // A corrected fact is read again: "vendo pan" turned into "soy diabética" becomes private by itself.
  const topic = row.kind === 'fact' && body ? topicOf(`${body.title}. ${body.detail ?? ''}`, body.topic) : undefined;
  if (body && topic) body = { ...body, topic };
  const nowPrivate = topic && SENSITIVE_TOPICS.includes(topic) ? true : change.private;
  const [next] = await executor
    .update(roxiItems)
    .set({
      ...(nowPrivate === undefined ? {} : { private: nowPrivate }),
      ...(body ? { bodySealed: sealBody(body) } : {}),
      ...(change.done === undefined ? {} : { doneAt: change.done ? new Date() : null }),
      ...(change.dueAt && row.kind === 'reminder' ? { dueAt: change.dueAt, notifiedAt: null } : {}),
      ...(change.step && row.kind === 'mission' && body?.steps?.every((step) => step.done) ? { doneAt: new Date() } : {}),
      updatedAt: new Date(),
    })
    .where(eq(roxiItems.id, row.id))
    .returning();
  return toView(next!);
}

export async function deleteItem(executor: Executor, userId: string, id: string, options: { privateOpen?: boolean } = {}): Promise<void> {
  const row = await owned(executor, userId, id);
  if (row.private && !options.privateOpen) throw errors.conflict('roxi.memory.error.locked');
  await executor.delete(roxiItems).where(eq(roxiItems.id, row.id));
}

const weekdayAt = (at: Date, timeZone: string): number => new Date(`${at.toLocaleDateString('en-CA', { timeZone })}T00:00:00Z`).getUTCDay();

/** The next time a repeating reminder comes round. */
export function nextDue(due: Date, repeat: Repeat, timeZone = 'America/Managua'): Date | null {
  if (repeat === 'none') return null;
  const next = new Date(due);
  const apart = HOURS_APART[repeat];
  if (apart) next.setUTCHours(next.getUTCHours() + apart);
  if (repeat === 'daily' || repeat === 'weekdays') next.setUTCDate(next.getUTCDate() + 1);
  // The day of the week is the member's, and an evening of theirs is already the next day here.
  if (repeat === 'weekdays') while ([SATURDAY, SUNDAY].includes(weekdayAt(next, timeZone))) next.setUTCDate(next.getUTCDate() + 1);
  if (repeat === 'weekly') next.setUTCDate(next.getUTCDate() + 7);
  if (repeat === 'monthly') next.setUTCMonth(next.getUTCMonth() + 1);
  if (repeat === 'yearly') next.setUTCFullYear(next.getUTCFullYear() + 1);
  return next;
}

/**
 * Reminders whose time has come: one notification each, then the next date
 * for a repeating one, or done for a one-off. Idempotent per due time.
 */
export async function deliverDueReminders(executor: Executor, now = new Date()): Promise<{ sent: number }> {
  const due = await executor
    .select()
    .from(roxiItems)
    .where(and(inArray(roxiItems.kind, ['reminder', 'capsule']), isNull(roxiItems.doneAt), lte(roxiItems.dueAt, now)))
    .limit(500);
  let sent = 0;
  for (const row of due) {
    await executor.transaction(async (tx) => {
      sent += await notify(tx, [
        {
          userId: row.userId,
          category: 'roxi',
          type: row.kind === 'capsule' ? 'roxi.capsule' : 'roxi.reminder',
          titleKey: row.kind === 'capsule' ? 'roxi.notify.capsule' : 'roxi.notify.reminder',
          bodyKey: row.kind === 'capsule' ? 'roxi.notify.capsule_body' : 'roxi.notify.reminder_body',
          // Which one, and not what it says: a telephone that rings is told by alerts/service.ts, sealed.
          params: { item: row.id },
          href: `/roxi/memory#item-${row.id}`,
          dedupeKey: `roxi-reminder:${row.id}:${row.dueAt!.toISOString()}`,
        },
      ]);
      const repeat = (REPEATS as readonly string[]).includes(row.repeat) ? (row.repeat as Repeat) : 'none';
      // world.ts reads this file too, so it is asked for here and not at the top.
      const zone = repeat === 'weekdays' ? (await (await import('./world')).memberClock(tx, row.userId, now)).timeZone : undefined;
      let next = row.kind === 'capsule' ? null : nextDue(row.dueAt!, repeat, zone);
      // After a day without service, one ring and not twelve.
      while (next && next <= now) next = nextDue(next, repeat, zone);
      await tx
        .update(roxiItems)
        .set(next ? { dueAt: next, notifiedAt: now, updatedAt: now } : { doneAt: now, notifiedAt: now, updatedAt: now })
        .where(eq(roxiItems.id, row.id));
    });
  }
  return { sent };
}

/** What a reminder says, for the telephone that rings. Null when it was deleted. */
export async function spoken(executor: Executor, userId: string, id: string): Promise<{ title: string; private: boolean; dueAt: Date | null } | null> {
  const [row] = await executor.select().from(roxiItems).where(and(eq(roxiItems.id, id), eq(roxiItems.userId, userId))).limit(1);
  return row ? { title: openBody(row.bodySealed).title, private: row.private, dueAt: row.dueAt } : null;
}

/** "En 10 minutos", pressed on the telephone. One that repeats keeps its hours, and this ring is one more. */
export async function putOff(executor: Executor, userId: string, id: string, minutes: number, now = new Date()): Promise<boolean> {
  const [row] = await executor.select().from(roxiItems).where(and(eq(roxiItems.id, id), eq(roxiItems.userId, userId), eq(roxiItems.kind, 'reminder'))).limit(1);
  if (!row) return false;
  const dueAt = new Date(now.getTime() + minutes * 60_000);
  if (row.repeat === 'none') await executor.update(roxiItems).set({ dueAt, doneAt: null, notifiedAt: null, updatedAt: now }).where(eq(roxiItems.id, row.id));
  else await executor.insert(roxiItems).values({ userId, kind: 'reminder', bodySealed: row.bodySealed, private: row.private, dueAt, repeat: 'none' });
  return true;
}

/**
 * What Roxi is told about the member's own goals, today's tasks, coming
 * reminders and remembered facts, when she asks (the `my_memory` tool) —
 * compact, for a model to read.
 */
export async function memoryForRoxi(executor: Executor, userId: string, today: string, timeZone: string, options: { privateOpen?: boolean } = {}): Promise<Record<string, unknown>> {
  const all = await listItems(executor, userId, undefined, { withPrivate: options.privateOpen });
  const items = all.filter((item) => !item.private);
  const soon = Date.now() + 14 * 86_400_000;
  return {
    goals: items.filter((item) => item.kind === 'goal' && !item.done).map(({ id, title, detail, target, progress }) => ({ id, title, detail, target, progress })),
    today: items.filter((item) => item.kind === 'task' && item.day === today).map(({ id, title, done }) => ({ id, title, done })),
    reminders: items
      .filter((item) => item.kind === 'reminder' && !item.done && item.dueAt && item.dueAt.getTime() < soon)
      // On the member's wall clock, with the zone named: a bare UTC instant is how Roxi read
      // 14:00Z back as "2 p.m." and promised a fix that changed nothing.
      .map(({ id, title, dueAt, repeat, action }) => ({ id, title, due_local: instantToWallTime(dueAt!, timeZone), repeat, action })),
    remembered: items.filter((item) => item.kind === 'fact').map(({ id, title, topic }) => ({ id, title, topic })),
    // Apart, so that she never reads one out by going down the list (docs/roxi/MEMORY.md).
    ...(options.privateOpen ? { private: all.filter((item) => item.private).map(({ id, kind, title, topic }) => ({ id, kind, title, topic })) } : { private_locked: await privateCount(executor, userId) }),
    moments: items.filter((item) => item.kind === 'moment').length,
    missions: items
      .filter((item) => item.kind === 'mission' && !item.done)
      .map(({ id, title, detail, target, steps }) => ({ id, title, detail, budget: target, steps: (steps ?? []).map((step, index) => ({ index, text: step.text, done: step.done })) })),
    watching: items.filter((item) => item.kind === 'watch' && !item.done).map(({ id, district, query, maxPrice, currency, placeName }) => ({ id, district, query, maxPrice, currency, place: placeName })),
    // A capsule's words are not read before it opens — not even by Roxi.
    capsules: items.filter((item) => item.kind === 'capsule').map(({ id, title, sealedUntil, dueAt }) => (sealedUntil ? { id, opens: sealedUntil.toISOString().slice(0, 10) } : { id, opened: dueAt?.toISOString().slice(0, 10), title })),
    milestones_saved: items.filter((item) => item.kind === 'milestone').length,
    time_zone: timeZone,
  };
}
