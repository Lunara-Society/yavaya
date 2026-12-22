import { requestContext } from '@/server/auth/context';
import { db } from '@/server/db/client';
import { acceptInvite, countCodeTry, readInvite } from '@/server/domains/sunrise/service';
import { forAnyone, forMember } from '../../../member';

export const dynamic = 'force-dynamic';

/** What an invitation says, before anybody signs in or says yes. `invite` is null when it no longer works. */
export const GET = forAnyone(async ({ userId, params }) => {
  await countCodeTry(db(), userId ?? (await requestContext()).addressHash ?? 'unknown');
  return { invite: await readInvite(db(), params.code ?? '', userId) };
});

/** Yes: { timeZone, byEmail? }. Counted before it is looked at, so a wrong code is never free. */
export const POST = forMember(async ({ userId, params, body }) => {
  await countCodeTry(db(), userId);
  return { invite: await db().transaction((tx) => acceptInvite(tx, userId, params.code ?? '', body)) };
});
