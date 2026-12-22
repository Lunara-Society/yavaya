import { db } from '@/server/db/client';
import { errors } from '@/server/errors';
import { siteUrl } from '@/server/seo';
import { closeDeal, countDealTry, dealCount, dealsToRate, openDeal, rateDeal } from '@/server/domains/mercadito/deals';
import { forMember, textOf } from '../member';

export const dynamic = 'force-dynamic';

/** "Trato hecho": the member's count, and the deals they have not said a word about. */
export const GET = forMember(async ({ userId }) => {
  const [count, waiting] = await Promise.all([dealCount(db(), userId), dealsToRate(db(), userId)]);
  return { count, waiting };
});

/** { action: 'open', listingId } shows a code; { action: 'close', token } scans one; { action: 'rate', dealId, good }. */
export const POST = forMember(async ({ userId, body }) => {
  if (body.action === 'open') {
    await countDealTry(db(), userId, 'open');
    const deal = await db().transaction((tx) => openDeal(tx, userId, textOf(body.listingId)));
    return { ...deal, url: `${siteUrl()}/trato/${deal.token}` };
  }
  if (body.action === 'close') {
    await countDealTry(db(), userId, 'scan');
    return { deal: await db().transaction((tx) => closeDeal(tx, userId, body.token)) };
  }
  if (body.action === 'rate') return db().transaction((tx) => rateDeal(tx, userId, { dealId: textOf(body.dealId), good: body.good }));
  throw errors.validation('deal.error.code');
});
