import { db } from '@/server/db/client';
import { siteUrl } from '@/server/seo';
import { companyAvailable, createRequest, myCompany, openRequests, ownCompanion, saveCompanion, setCompanionActive, waitingCount } from '@/server/domains/company/service';
import { forAnyone, forMember } from '../member';

export const dynamic = 'force-dynamic';

/**
 * "No vas solo" (docs/COMPANY.md): everything the app's screen needs in one
 * answer. Signed out, only how many people are waiting: never who, where or why.
 */
export const GET = forAnyone(async ({ userId }) => {
  const [waiting, me, mine] = await Promise.all([waitingCount(db()), userId ? ownCompanion(db(), userId) : null, userId ? myCompany(db(), userId) : []]);
  return {
    available: companyAvailable(),
    waiting,
    me,
    mine: mine.map((item) => ({ ...item, follow: item.follow ? `${siteUrl()}/salud/compania/${item.follow}` : null })),
    open: userId && me?.active ? await openRequests(db(), userId) : [],
  };
});

/** Asks for company. */
export const POST = forMember(async ({ userId, body }) => ({ id: await db().transaction((tx) => createRequest(tx, userId, body)) }));

/** The companion's own page: { active } only turns it on or off; anything else saves it. */
export const PATCH = forMember(async ({ userId, body }) => {
  const { active } = body;
  await db().transaction((tx) => (typeof active === 'boolean' && Object.keys(body).length === 1 ? setCompanionActive(tx, userId, active) : saveCompanion(tx, userId, body)));
});
