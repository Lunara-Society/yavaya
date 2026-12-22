import { db } from '@/server/db/client';
import { mailSoon } from '@/server/domains/sunrise/mail-soon';
import { canMailSunrises, mySunrise, raiseSun, saveSunrise, theirSunrises } from '@/server/domains/sunrise/service';
import { forMember } from '../member';

export const dynamic = 'force-dynamic';

const stateFor = async (userId: string) => {
  const [mine, theirs] = await Promise.all([mySunrise(db(), userId), theirSunrises(db(), userId)]);
  return { mine, theirs, mail: canMailSunrises() };
};

/** "Buenos días" (docs/SUNRISE.md): the member's own window, and those of their people. */
export const GET = forMember(({ userId }) => stateFor(userId));

/** The sun came up: { timeZone, at?, call? }. */
export const POST = forMember(async ({ userId, body }) => {
  await db().transaction((tx) => raiseSun(tx, userId, body));
  mailSoon();
  return stateFor(userId);
});

/** The hour by which it should be up, or days of rest: { timeZone, byMinute?, restDays? }. */
export const PATCH = forMember(async ({ userId, body }) => {
  await db().transaction((tx) => saveSunrise(tx, userId, body));
  mailSoon();
  return stateFor(userId);
});
