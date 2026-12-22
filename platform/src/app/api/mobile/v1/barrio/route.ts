import { db } from '@/server/db/client';
import { countSignal, liveCuts, sendSignal } from '@/server/domains/barrio/service';
import { forAnyone, forMember } from '../member';

export const dynamic = 'force-dynamic';

/** Live cuts of power, water and internet, as the neighbours tell them. */
export const GET = forAnyone(async ({ userId, locale }) => ({ cuts: await liveCuts(db(), { viewerId: userId, locale }) }));

/** One word about it: { service, state, placeCode }. */
export const POST = forMember(async ({ userId, body, locale }) => {
  await countSignal(db(), userId, body.service);
  await db().transaction((tx) => sendSignal(tx, userId, { service: body.service, state: body.state, placeCode: body.placeCode }));
  return { cuts: await liveCuts(db(), { viewerId: userId, locale }) };
});
