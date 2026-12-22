import { db } from '@/server/db/client';
import { inviteToSunrise } from '@/server/domains/sunrise/service';
import { forMember } from '../../member';

export const dynamic = 'force-dynamic';

/** A code for one person: { whose: 'mine' | 'yours', timeZone }. */
export const POST = forMember(({ userId, body }) => db().transaction((tx) => inviteToSunrise(tx, userId, { whose: body.whose, timeZone: body.timeZone })));
