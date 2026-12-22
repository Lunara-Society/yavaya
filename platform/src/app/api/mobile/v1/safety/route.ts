import { db } from '@/server/db/client';
import { DomainError, errors } from '@/server/errors';
import { RATE_LIMITS, consumeRateLimit } from '@/server/security/rate-limit';
import { memberByYayId, myBlocks, setBlocked } from '@/server/domains/safety/blocks';
import { report } from '@/server/domains/safety/reports';
import { forMember, textOf } from '../member';

export const dynamic = 'force-dynamic';

/** Whom the member has blocked. */
export const GET = forMember(async ({ userId }) => ({ blocks: await myBlocks(db(), userId) }));

/** { action: 'report', kind, id, reason, note?, quote? } or { action: 'block' | 'unblock', yayId }. */
export const POST = forMember(async ({ userId, body }) => {
  if (body.action === 'report') {
    const rate = await consumeRateLimit(db(), RATE_LIMITS.report, userId);
    if (!rate.allowed) throw new DomainError('rate_limited', 'safety.error.wait');
    return db().transaction((tx) => report(tx, userId, { kind: body.kind, id: body.id, reason: body.reason, note: body.note, quote: body.quote }));
  }
  const on = body.action === 'block';
  if (!on && body.action !== 'unblock') throw errors.validation('safety.error.report');
  const other = await memberByYayId(db(), textOf(body.yayId));
  if (!other) throw errors.notFound('user');
  await db().transaction((tx) => setBlocked(tx, { userId, otherUserId: other.id, on }));
  return { blocks: await myBlocks(db(), userId) };
});
