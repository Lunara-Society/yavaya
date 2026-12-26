import 'server-only';
import { and, desc, eq, inArray } from 'drizzle-orm';
import { BUSINESS_PLANS as P } from '@/config/business-rules';
import type { Executor } from '@/server/db/client';
import { businessClients } from '@/server/db/schema';
import { errors } from '@/server/errors';
import { recordAudit } from '@/server/domains/audit/service';
import { normalizePhone } from '@/server/domains/roxi/fiado';
import { generateReadableCode } from '@/server/security/crypto';
import { cleanCode, codeHash, givesOf, line, monthStart, offerOf, openCode, phoneMark, plansAvailable, receiptsOf, sealCode, sealPerson, todayOf, workOf, type Client, type Done, type PlanKey, type PlanState, type Receipt } from './base';
import { cardsReady, setRenewal } from './billing';
import { tellTeam } from './team';

/** What anybody can do: ask for a plan, and look at their own with the address that they were given. */
export type Asked = { name: string; what: string; town: string; person: string; phone: string };
/** At least one letter. Matches "Doña Mirna"; rejects "123". Tester: https://regex101.com/?flavor=javascript&flags=u&regex=%5Cp%7BL%7D */
const LETTER = /\p{L}/u;
export function readAsked(input: Asked): Asked & { digits: string } {
  const [name, what, town, person] = [line(input.name, P.nameMaxLength), line(input.what, P.whatMaxLength), line(input.town, P.townMaxLength), line(input.person, P.nameMaxLength)];
  if (!LETTER.test(name)) throw errors.validation('plans.error.name');
  if (!LETTER.test(what)) throw errors.validation('plans.error.what');
  if (!LETTER.test(town)) throw errors.validation('plans.error.town');
  if (!LETTER.test(person)) throw errors.validation('plans.error.person');
  const digits = normalizePhone(input.phone, P.phonePrefix);
  if (!digits) throw errors.validation('plans.error.phone');
  return { name, what, town, person, phone: input.phone, digits };
}
export async function writeClient(tx: Executor, asked: Asked & { digits: string }, more: { ownerUserId?: string | null; broughtByUserId?: string | null }): Promise<{ id: string; code: string }> {
  const code = generateReadableCode(P.codeLength);
  const [row] = await tx.insert(businessClients).values({
    name: asked.name, what: asked.what, town: asked.town, personSealed: sealPerson(asked.person), phoneSealed: sealPerson(asked.digits), phoneMark: phoneMark(asked.digits), codeSealed: sealCode(code), codeHash: codeHash(code),
    currencyCode: P.currency, ownerUserId: more.ownerUserId ?? null, broughtByUserId: more.broughtByUserId ?? null,
  }).returning({ id: businessClients.id });
  return { id: row!.id, code };
}

/** A telephone that already asked gets the same thanks and no address: the address of a business is for whoever asked first, and not for whoever knows its number. */
export async function askForPlan(tx: Executor, input: Asked, userId: string | null): Promise<{ code: string | null }> {
  if (!plansAvailable()) throw errors.conflict('plans.error.unavailable');
  const asked = readAsked(input);
  const [before] = await tx.select({ id: businessClients.id }).from(businessClients).where(and(eq(businessClients.phoneMark, phoneMark(asked.digits)), inArray(businessClients.state, ['asked', 'accepted', 'free', 'paying']))).limit(1);
  if (before) return { code: null };
  const { id, code } = await writeClient(tx, asked, { ownerUserId: userId });
  await recordAudit(tx, { actorType: userId ? 'user' : 'system', ...(userId ? { actorUserId: userId } : {}), action: 'plans.asked', subjectType: 'business_client', subjectId: id, metadata: {} });
  await tellTeam(tx, id, 'asked', { name: asked.name, town: asked.town });
  return { code };
}

const byCode = async (executor: Executor, code: string, lock = false): Promise<Client | null> => {
  if (!plansAvailable() || cleanCode(code).length !== P.codeLength) return null;
  const query = executor.select().from(businessClients).where(eq(businessClients.codeHash, codeHash(code))).limit(1);
  const [row] = await (lock ? query.for('update') : query);
  return row && row.state !== 'discarded' ? row : null;
};
export type MyPlan = {
  /** What is known of their card: nothing of it but that it is there. `missing`: the place is taken with it, and it is not registered. */ card: { state: 'missing' | 'on' | 'trouble' | 'none'; chargeOn: string | null; subscription: string | null }; /** Somebody's account has it. */ owned: boolean;
  code: string; name: string; state: PlanState; plan: PlanKey; priceMinor: number; currency: string; link: string | null; publishedOn: string | null; freeUntil: string | null; askOn: string | null; answer: 'yes' | 'no' | null;
  paidUntil: string | null; priceUntil: string | null; endedOn: string | null; done: Done; gives: Done; receipts: Receipt[]; today: string;
};
/** With the address, and nothing about who runs it: whoever they send it to sees how the plan goes, and no telephone. */
export async function readMyPlan(executor: Executor, code: string, now = new Date()): Promise<MyPlan | null> {
  const row = await byCode(executor, code);
  if (!row) return null;
  const receipts = await receiptsOf(executor, row.id);
  const offer = row.priceMinor === null ? await offerOf(executor, now) : null;
  const plan = (row.priceMinor === null && row.plan === 'founder' && !offer?.open ? 'normal' : row.plan) as PlanKey;
  const card = row.cardSubscription ? (row.cardTrouble ? 'trouble' : 'on') : row.state === 'asked' && plan === 'founder' && cardsReady() ? 'missing' : 'none';
  return {
    card: { state: card, chargeOn: row.chargeOn, subscription: row.cardSubscription }, owned: row.ownerUserId !== null,
    code: openCode(row.codeSealed), name: row.name, state: row.state as PlanState, plan, priceMinor: row.priceMinor ?? P[plan].priceMinor, currency: row.currencyCode, link: row.link, publishedOn: row.publishedOn, freeUntil: row.freeUntil, askOn: row.askOn,
    answer: row.answer as MyPlan['answer'], paidUntil: row.paidUntil, priceUntil: row.priceUntil, endedOn: row.endedOn, done: await workOf(executor, row.id, monthStart(row, receipts, todayOf(now))), gives: givesOf(row.plan), receipts, today: todayOf(now),
  };
}
/** The plan of a member who asked from their account: the last one. */
export async function planOf(executor: Executor, userId: string): Promise<{ code: string } | null> {
  if (!plansAvailable()) return null;
  const [row] = await executor.select({ code: businessClients.codeSealed }).from(businessClients).where(and(eq(businessClients.ownerUserId, userId), inArray(businessClients.state, ['asked', 'accepted', 'free', 'paying']))).orderBy(desc(businessClients.createdAt)).limit(1);
  const code = row ? openCode(row.code) : '';
  return code ? { code } : null;
}
/** Whoever has the address and an account keeps the plan in it. The first one who does. */
export async function keepPlan(tx: Executor, code: string, userId: string, now = new Date()): Promise<void> {
  const row = await byCode(tx, code, true);
  if (!row) throw errors.notFound('plan');
  if (row.ownerUserId) return;
  await tx.update(businessClients).set({ ownerUserId: userId, updatedAt: now }).where(eq(businessClients.id, row.id));
  await recordAudit(tx, { actorType: 'user', actorUserId: userId, action: 'plans.kept', subjectType: 'business_client', subjectId: row.id, metadata: {} });
}
/** "Sí, sigamos" and "No, gracias". A no while they are paying is a cancellation: the team gives back what was not delivered. With a card, a no is what stops the charge. */
export async function answerPlan(tx: Executor, code: string, answer: 'yes' | 'no', now = new Date()): Promise<void> {
  const row = await byCode(tx, code, true);
  if (!row) throw errors.notFound('plan');
  const early = row.state === 'accepted' && row.cardSubscription !== null && answer === 'no';
  if (!early && !['free', 'paying'].includes(row.state)) throw errors.conflict('plans.error.changed');
  if (row.answer === answer) return;
  // First where the money is: if that does not work, they are told, and nothing says that it is cancelled.
  if (row.cardSubscription) await setRenewal(row.cardSubscription, answer === 'yes');
  // Before their page is published there is nothing to wait for: it ends now and the place is free again.
  await tx.update(businessClients).set({ answer, answeredAt: now, updatedAt: now, ...(early ? { state: 'ended', endedOn: todayOf(now) } : {}) }).where(eq(businessClients.id, row.id));
  await recordAudit(tx, { actorType: 'system', action: `plans.answered_${answer}`, subjectType: 'business_client', subjectId: row.id, metadata: { state: row.state } });
  await tellTeam(tx, row.id, answer === 'yes' ? 'yes' : row.state === 'paying' ? 'cancels' : 'no', { name: row.name, town: row.town });
}
