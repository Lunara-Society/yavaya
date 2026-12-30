import { z } from 'zod';
import { db } from '@/server/db/client';
import { errors } from '@/server/errors';
import { changeDesk } from '@/server/domains/work/desk';
import { schedule } from '@/server/domains/work/interviews';
import { workspace } from '@/server/domains/work/summary';
import { activeMember, apply, applicationMessageSchema, withdrawApplication, type PostCard } from '@/server/domains/work/service';
import { consumeRateLimit, RATE_LIMITS } from '@/server/security/rate-limit';
import { forMember } from '../member';

export const dynamic = 'force-dynamic';
const view = (p: PostCard) => ({ id:p.id, title:p.title, detail:p.payText, place:p.placeName, status:p.status, deadline:p.expiresAt,
  mode:p.placeMode, employment:p.employment, verified:!!p.employerVerified, featured:p.featured, employer:p.companyName || p.employerName });

export const GET = forMember(async ({ userId, locale, t }) => {
  await activeMember(db(), userId);
  const desk = await workspace(db(), userId, locale, t);
  return {
    hasProfile: desk.hasProfile, meetings: desk.meetings, saved: desk.saved.map(view), searches: desk.searches,
    matches: desk.suggestions.map(p => ({ ...view(p), why:p.why })),
    applications: desk.applications.map(p => ({...view(p), applicationId:p.applicationId, stage:p.applicationStatus, updated:p.lastUpdate})),
    posts: desk.posts.map(p => ({ ...view(p), count:p.applicationCount })),
  };
});

export const POST = forMember(async ({ userId, body }) => {
  if (body.operation === 'interview') {
    await db().transaction(tx => schedule(tx, userId, body));
  } else if (body.operation === 'apply') {
    const parsed = z.object({ postId:z.string().uuid(), message:applicationMessageSchema }).safeParse(body);
    if (!parsed.success) throw errors.validation('work.error.message');
    const limit = await consumeRateLimit(db(), RATE_LIMITS.publishStandard, 'work:' + userId);
    if (!limit.allowed) throw errors.validation('work.error.rate_limited');
    await db().transaction(tx => apply(tx, { candidateUserId:userId, ...parsed.data }));
  } else if (body.operation === 'withdraw') {
    const id = z.string().uuid().safeParse(body.applicationId);
    if (!id.success) throw errors.validation('error.validation_failed');
    await db().transaction(tx => withdrawApplication(tx, {candidateUserId:userId,applicationId:id.data}));
  } else {
    await db().transaction(tx => changeDesk(tx,userId,body));
  }
});
