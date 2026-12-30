import 'server-only';
import { and, eq, gt, inArray, lte, or, sql } from 'drizzle-orm';
import { z } from 'zod';
import type { Executor } from '@/server/db/client';
import { workApplications as a, workInterviews as i, workPosts as p, users } from '@/server/db/schema';
import { activeMember } from './service';
import { recordAudit } from '@/server/domains/audit/service';
import { notify } from '@/server/domains/notifications/service';
import { errors } from '@/server/errors';

const request = z.object({
  action: z.enum(['propose', 'accept', 'change', 'cancel']),
  applicationId: z.string().uuid(),
  revision: z.union([z.string().uuid(), z.literal('')]),
});
const slot = z.object({
  mode: z.enum(['phone', 'video', 'person']),
  startsAt: z.iso.datetime(),
  zone: z.string().min(1).max(80).refine(zone => {
    try { new Intl.DateTimeFormat('en', { timeZone: zone }); return true; } catch { return false; }
  }),
});

const available = (now: Date) => and(eq(a.status, 'shortlisted'), eq(p.status, 'open'), gt(p.expiresAt, now),
  sql`exists (select 1 from work_employers e join users u on u.id=e.user_id where e.user_id=${p.employerUserId} and e.status='approved' and u.status='active')`,
  sql`exists (select 1 from work_profiles c join users u on u.id=c.user_id where c.user_id=${a.candidateUserId} and c.status='active' and u.status='active')`);

export type Interview = typeof i.$inferSelect;
export async function interviews(db: Executor, userId: string, postId?: string) {
  const rows = await db.select({ meeting: i, postId: p.id, title: p.title, employerId: p.employerUserId })
    .from(i).innerJoin(a, eq(a.id, i.applicationId)).innerJoin(p, eq(a.postId, p.id))
    .where(and(available(new Date()), or(eq(p.employerUserId, userId), eq(a.candidateUserId, userId)),
      postId ? eq(p.id, postId) : undefined)).orderBy(i.startsAt);
  return rows.map(({ meeting, postId, title, employerId }) => ({ ...meeting, postId, title, employer: employerId === userId }));
}

/** Lock the post and application, then check the invitation revision. An old tab cannot accept a changed appointment. */
export async function schedule(tx: Executor, userId: string, input: unknown) {
  const data = request.safeParse(input);
  if (!data.success) throw errors.validation('error.validation_failed');
  const { action, applicationId, revision } = data.data;
  await activeMember(tx, userId);
  const [pair] = await tx.select({ post: p, app: a }).from(a).innerJoin(p, eq(p.id, a.postId))
    .where(and(eq(a.id, applicationId), or(eq(p.employerUserId, userId), eq(a.candidateUserId, userId))))
    .for('update');
  if (!pair) throw errors.notFound('work_application');
  const { post, app } = pair;
  const employer = userId === post.employerUserId;
  if ((action === 'propose' && !employer) || ((action === 'accept' || action === 'change') && employer)) throw errors.forbidden();
  const participants = [app.candidateUserId, post.employerUserId];
  await tx.select({ id: users.id }).from(users).where(inArray(users.id, participants)).orderBy(users.id).for('update');
  const now = new Date();
  const [allowed] = await tx.select({ id: a.id }).from(a).innerJoin(p, eq(p.id, a.postId))
    .where(and(eq(a.id, applicationId), available(now)));
  if (!allowed) throw errors.conflict('work.meet.unavailable');
  const [old] = await tx.select().from(i).where(eq(i.applicationId, applicationId));
  if ((old?.revision ?? '') !== revision) throw errors.conflict('work.meet.stale');
  const version = crypto.randomUUID();
  if (action === 'propose') {
    const proposal = slot.safeParse(input);
    if (!proposal.success) throw errors.validation('work.meet.invalid');
    const startsAt = new Date(proposal.data.startsAt);
    if (startsAt <= now || startsAt >= post.expiresAt) throw errors.validation('work.meet.invalid');
    if (old?.status === 'accepted' && old.startsAt > now) throw errors.conflict('work.meet.stale');
    const fields = { revision: version, startsAt, mode: proposal.data.mode, zone: proposal.data.zone, status: 'proposed', updatedAt: now };
    await tx.insert(i).values({ applicationId, ...fields }).onConflictDoUpdate({ target: i.applicationId, set: fields });
  } else {
    if (!old || old.startsAt <= now || !(old.status === 'proposed' || (old.status === 'accepted' && action !== 'accept')))
      throw errors.conflict('work.meet.stale');
    if (action === 'accept') {
      const [collision] = await tx.select({ id: a.id }).from(i).innerJoin(a, eq(a.id, i.applicationId)).innerJoin(p, eq(p.id, a.postId))
        .where(and(available(now), eq(i.startsAt, old.startsAt), eq(i.status, 'accepted'),
          or(inArray(a.candidateUserId, participants), inArray(p.employerUserId, participants)))).limit(1);
      if (collision) throw errors.conflict('work.meet.busy');
    }
    const status = action === 'accept' ? 'accepted' : action === 'change' ? 'requested' : 'cancelled';
    await tx.update(i).set({ revision: version, status, updatedAt: now }).where(eq(i.applicationId, applicationId));
  }
  await recordAudit(tx, { actorType: 'user', actorUserId: userId, action: 'work.interview_' + action, subjectType: 'work_application', subjectId: applicationId, district: 'works' });
  await notify(tx, [{ userId: employer ? app.candidateUserId : post.employerUserId, category: 'work', type: 'work.interview',
    titleKey: 'notify.work.' + action, params: { title: post.title }, href: '/work/posts/' + post.id + '#meet-' + applicationId,
    dedupeKey: 'interview:' + version, subjectId: post.id }]);
  return post.id;
}

export async function remindMeetings(tx: Executor, now = new Date()) {
  const rows = await tx.select({ meeting: i, postId: p.id, title: p.title, employer: p.employerUserId, candidate: a.candidateUserId })
    .from(i).innerJoin(a, eq(a.id, i.applicationId)).innerJoin(p, eq(p.id, a.postId))
    .where(and(available(now), eq(i.status, 'accepted'), gt(i.startsAt, now), lte(i.startsAt, new Date(now.getTime() + 3600000))));
  let sent = 0;
  for (const row of rows) {
    sent += await notify(tx, [row.employer, row.candidate].map(userId => ({
      userId, category: 'work' as const, type: 'work.interview', titleKey: 'notify.work.soon', params: { title: row.title },
      href: '/work/posts/' + row.postId + '#meet-' + row.meeting.applicationId,
      dedupeKey: 'interview:soon:' + row.meeting.revision, subjectId: row.postId,
    })));
  }
  return sent;
}
