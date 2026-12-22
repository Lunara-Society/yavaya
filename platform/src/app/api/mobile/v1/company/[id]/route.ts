import { db } from '@/server/db/client';
import { errors } from '@/server/errors';
import { arrive, cancel, chooseCompanion, countCodeGuess, finish, offerCompany, sendUpdate, thank, withdrawOffer } from '@/server/domains/company/service';
import { forMember, textOf } from '../../member';

export const dynamic = 'force-dynamic';

/** One step in a request for company: { action, … }. Who may do what is decided in the service. */
export const POST = forMember(async ({ userId, body, params }) => {
  const requestId = params.id ?? '';
  // Counted before it is checked, and outside the step's own transaction, so a wrong code is never free.
  if (body.action === 'arrive') await countCodeGuess(db(), requestId);
  const steps: Record<string, Parameters<ReturnType<typeof db>['transaction']>[0]> = {
    offer: (tx) => offerCompany(tx, userId, requestId),
    withdraw: (tx) => withdrawOffer(tx, userId, requestId),
    choose: (tx) => chooseCompanion(tx, userId, { requestId, companionId: textOf(body.companionId) }),
    arrive: (tx) => arrive(tx, userId, { requestId, code: body.code }),
    update: (tx) => sendUpdate(tx, userId, { requestId, update: body.update }),
    finish: (tx) => finish(tx, userId, requestId),
    cancel: (tx) => cancel(tx, userId, requestId),
    thank: (tx) => thank(tx, userId, requestId),
  };
  const step = Object.hasOwn(steps, textOf(body.action)) ? steps[textOf(body.action)] : undefined;
  if (!step) throw errors.validation('company.error.incomplete');
  await db().transaction(step);
});
