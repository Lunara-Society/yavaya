import 'server-only';
import { and, desc, eq, gt, inArray, lt, lte, ne, notExists, sql } from 'drizzle-orm';
import { z } from 'zod';
import type { Database, Executor } from '@/server/db/client';
import { demoContent, locations, users, workApplications, workEmployers, workPosts, workProfiles, workSavedPosts, workSearches } from '@/server/db/schema';
import { recordAudit } from '@/server/domains/audit/service';
import { dayKey, notify } from '@/server/domains/notifications/service';
import { errors } from '@/server/errors';
import { asCompared, fits } from '@/server/search/fit';
import { activeMember, cardColumns, getProfile, OFFER_SOUGHT, toCard, type CardRow } from './service';
import { workSearch } from './search';

const audit = (tx: Executor, userId: string, action: string, id: string, subjectType = 'work_search') =>
  recordAudit(tx, { actorType: 'user', actorUserId: userId, action: 'work.' + action, subjectType, subjectId: id, district: 'works' });

export const deskRequest = z.discriminatedUnion('action', [
  z.object({ action: z.literal('bookmark'), id: z.string().uuid(), enabled: z.boolean() }),
  z.object({ action: z.literal('save'), query: z.string().max(1200), enabled: z.boolean() }),
  z.object({ action: z.literal('alerts'), id: z.string().uuid(), enabled: z.boolean() }),
  z.object({ action: z.literal('forget'), id: z.string().uuid() }),
]);

export async function changeDesk(tx: Executor, userId: string, input: unknown) {
  const parsed = deskRequest.safeParse(input);
  if (!parsed.success) throw errors.validation('error.validation_failed');
  await activeMember(tx, userId);
  const cmd = parsed.data;
  if (cmd.action === 'bookmark') {
    if (cmd.enabled) {
      const [post] = await tx.select({ id: workPosts.id }).from(workPosts)
        .where(and(eq(workPosts.id, cmd.id), ne(workPosts.employerUserId, userId), eq(workPosts.status, 'open'), gt(workPosts.expiresAt, new Date()))).for('share');
      if (!post) throw errors.conflict('work.error.closed');
      const added = await tx.insert(workSavedPosts).values({ userId, postId: cmd.id }).onConflictDoNothing().returning();
      if (added.length) await audit(tx, userId, 'bookmarked', cmd.id, 'work_post');
    } else {
      const gone = await tx.delete(workSavedPosts).where(and(eq(workSavedPosts.userId, userId), eq(workSavedPosts.postId, cmd.id))).returning();
      if (gone.length) await audit(tx, userId, 'unbookmarked', cmd.id, 'work_post');
    }
    return;
  }
  if (cmd.action === 'save') {
    const search = workSearch(Object.fromEntries(new URLSearchParams(cmd.query)));
    const place = search.place || 'all';
    if (place !== 'all') {
      const [town] = await tx.select({ id: locations.id }).from(locations).where(and(eq(locations.code, place), eq(locations.isActive, true)));
      if (!town) throw errors.validation('work.error.location');
    }
    const href = search.href(1, place);
    const [saved] = await tx.insert(workSearches).values({ userId, href, alerts: cmd.enabled })
      .onConflictDoNothing().returning();
    if (saved) await audit(tx, userId, 'search_saved', saved.id);
    else if (cmd.enabled) {
      const [changed] = await tx.update(workSearches).set({ alerts: true, checkedAt: new Date() })
        .where(and(eq(workSearches.userId, userId), eq(workSearches.href, href), eq(workSearches.alerts, false))).returning();
      if (changed) await audit(tx, userId, 'search_on', changed.id);
    }
    return;
  }
  const mine = and(eq(workSearches.id, cmd.id), eq(workSearches.userId, userId));
  if (cmd.action === 'forget') {
    const removed = await tx.delete(workSearches).where(mine).returning();
    if (removed.length) await audit(tx, userId, 'search_deleted', cmd.id);
  } else {
    const changed = await tx.update(workSearches).set({ alerts: cmd.enabled, checkedAt: new Date() })
      .where(and(mine, ne(workSearches.alerts, cmd.enabled))).returning();
    if (changed.length) await audit(tx, userId, cmd.enabled ? 'search_on' : 'search_off', cmd.id);
  }
}

export async function savedIds(db: Executor, userId: string) {
  const rows = await db.select({ id: workSavedPosts.postId }).from(workSavedPosts).where(eq(workSavedPosts.userId, userId));
  return rows.map(r => r.id);
}

export async function savedBoard(db: Executor, userId: string, locale: string) {
  const [bookmarks, searches] = await Promise.all([
    db.select(cardColumns).from(workSavedPosts).innerJoin(workPosts, eq(workPosts.id, workSavedPosts.postId))
      .innerJoin(locations, eq(locations.id, workPosts.locationId)).innerJoin(users, eq(users.id, workPosts.employerUserId))
      .where(and(eq(workSavedPosts.userId, userId), ne(workPosts.status, 'removed'))).orderBy(desc(workSavedPosts.createdAt)),
    db.select({ id: workSearches.id, href: workSearches.href, alerts: workSearches.alerts })
      .from(workSearches).where(eq(workSearches.userId, userId)).orderBy(desc(workSearches.createdAt)),
  ]);
  return { saved: bookmarks.map(row => toCard(row as CardRow, locale)), searches };
}

const eligible = (db: Executor, userId: string, now: Date) => and(
  eq(workPosts.status, 'open'), gt(workPosts.expiresAt, now), ne(workPosts.employerUserId, userId),
  eq(users.status, 'active'), eq(workEmployers.status, 'approved'),
  notExists(db.select({ id: workApplications.id }).from(workApplications)
    .where(and(eq(workApplications.postId, workPosts.id), eq(workApplications.candidateUserId, userId)))),
  notExists(db.select({ id: demoContent.subjectId }).from(demoContent).where(sql`${demoContent.subjectId} = ${workPosts.id}::text`)),
);

/** Reasons come from member-selected fields, geography and literal skills. No paid ranking or inferred personal traits. */
export async function roxiMatches(db: Executor, userId: string, locale: string, since?: Date, now = new Date()) {
  const profile = await getProfile(db, userId);
  if (!profile || profile.status !== 'active' || !profile.fields.length || (since && !profile.openToWork)) return [];
  const [home] = await db.select({ code: locations.code, path: locations.path }).from(locations).where(eq(locations.id, profile.locationId));
  if (!home) return [];
  const region = home.path.at(-1) ?? home.code;
  const near = sql<boolean>`(${locations.code} = ${home.code} or ${home.code} = any(${locations.path}))`;
  const regional = sql<boolean>`(${locations.code} = ${region} or ${region} = any(${locations.path}))`;
  const terms = [...new Set((profile.skills || '').split(/[,;•\n]/).map(v => v.trim()).filter(v => v.length > 1))].slice(0, 24);
  const haystack = asCompared(sql`concat_ws(' ', ${workPosts.title}, ${workPosts.description}, ${workPosts.requirements})`);
  const skill = terms.length ? sql<string | null>`(select word from unnest(array[${sql.join(terms.map(v => sql`${v}::text`), sql`,`)}]) as word
    where strpos(${haystack}, ${asCompared(sql`word`)}) > 0 limit 1)` : sql<null>`null::text`;
  const rows = await db.select({ ...cardColumns, near, regional, skill }).from(workPosts)
    .innerJoin(users, eq(users.id, workPosts.employerUserId)).innerJoin(workEmployers, eq(workEmployers.userId, users.id))
    .innerJoin(locations, eq(locations.id, workPosts.locationId))
    .where(and(eligible(db, userId, now), inArray(workPosts.field, profile.fields), since ? gt(workPosts.createdAt, since) : undefined,
      sql`(${near} or ${regional} or ${workPosts.placeMode} = 'remote')`))
    .orderBy(desc(sql`(${skill} is not null)`), desc(near), desc(workPosts.createdAt), desc(workPosts.id)).limit(since ? 1 : 6);
  return rows.map(({ near: local, regional: area, skill: keyword, ...row }) => ({
    ...toCard(row as CardRow, locale), reason: local ? 'local' : row.placeMode === 'remote' ? 'remote' : 'region', keyword,
  }));
}

/** Scheduled separately from posting. Advance the cursor and write the notice atomically.
 * Leave an overlap for commits in flight. The per-field daily key also covers profile alerts. */
export async function checkSearches(db: Database, now = new Date()) {
  let sent = 0;
  let checked = 0;
  const cutoff = new Date(now.getTime() - 60_000);
  for (;;) {
    const batch = await db.transaction(async tx => {
      const rows = await tx.select({ item: workSearches, status: users.status, profile: workProfiles.status })
        .from(workSearches).innerJoin(users, eq(users.id, workSearches.userId))
        .leftJoin(workProfiles, eq(workProfiles.userId, users.id))
        .where(and(eq(workSearches.alerts, true), lt(workSearches.checkedAt, cutoff)))
        .orderBy(workSearches.checkedAt).limit(32).for('update', { of: workSearches, skipLocked: true });
      let count = 0;
      for (const { item, status, profile } of rows) {
        if (status !== 'active' || profile === 'suspended') continue;
        const { filters: f, place } = workSearch(Object.fromEntries(new URL(item.href, 'https://yavaya.lat').searchParams));
        const matches = await tx.selectDistinctOn([workPosts.field], { id: workPosts.id, field: workPosts.field }).from(workPosts)
          .innerJoin(users, eq(users.id, workPosts.employerUserId)).innerJoin(workEmployers, eq(workEmployers.userId, users.id))
          .innerJoin(locations, eq(locations.id, workPosts.locationId))
          .where(and(eligible(tx, item.userId, now), gt(workPosts.createdAt, item.checkedAt), lte(workPosts.createdAt, cutoff),
            f.field ? eq(workPosts.field, f.field) : undefined, f.employment ? eq(workPosts.employment, f.employment) : undefined,
            f.kind === 'job' || f.kind === 'project' ? eq(workPosts.kind, f.kind) : undefined,
            f.remoteOnly ? eq(workPosts.placeMode, 'remote') : undefined,
            place && place !== 'all' ? sql`(${locations.code} = ${place} or ${place} = any(${locations.path}))` : undefined,
            f.look ? fits(OFFER_SOUGHT, f.look) : undefined))
          .orderBy(workPosts.field, desc(workPosts.createdAt));
        if (matches.length) count += await notify(tx, [{
          userId: item.userId, category: 'work', type: 'work.search', titleKey: 'notify.work.search',
          href: item.href, subjectId: matches[0]!.id, dedupeKey: `work.new:${matches[0]!.field}:${dayKey(now)}`,
        }]);
      }
      if (rows.length) await tx.update(workSearches).set({ checkedAt: cutoff }).where(inArray(workSearches.id, rows.map(r => r.item.id)));
      return { size: rows.length, count };
    });
    checked += batch.size;
    sent += batch.count;
    if (batch.size < 32) return { checked, sent };
  }
}
