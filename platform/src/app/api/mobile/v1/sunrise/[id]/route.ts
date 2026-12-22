import { db } from '@/server/db/client';
import { errors } from '@/server/errors';
import { mailSoon } from '@/server/domains/sunrise/mail-soon';
import { sayWeSpoke, sendHug, setSunriseEmail, stopSharing } from '@/server/domains/sunrise/service';
import { forMember, textOf } from '../../member';

export const dynamic = 'force-dynamic';

/** One thing done about somebody's window: { action: 'hug' | 'spoke' | 'email', on? }. Who may is decided in the service. */
export const POST = forMember(async ({ userId, body, params }) => {
  const pairId = params.id ?? '';
  const steps: Record<string, Parameters<ReturnType<typeof db>['transaction']>[0]> = {
    hug: (tx) => sendHug(tx, userId, pairId),
    spoke: (tx) => sayWeSpoke(tx, userId, pairId),
    email: (tx) => setSunriseEmail(tx, userId, pairId, body.on === true),
  };
  const action = textOf(body.action);
  const step = Object.hasOwn(steps, action) ? steps[action] : undefined;
  if (!step) throw errors.validation('sunrise.error.incomplete');
  await db().transaction(step);
  mailSoon();
});

/** Either of the two ends it. */
export const DELETE = forMember(async ({ userId, params }) => {
  await db().transaction((tx) => stopSharing(tx, userId, params.id ?? ''));
  mailSoon();
});
