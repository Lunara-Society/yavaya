import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { and, eq } from 'drizzle-orm';
import { resetServerEnvCache } from '@/config/env';
import { closeDb, db } from '@/server/db/client';
import { businessClients, businessPayments, businessWork, notifications, users } from '@/server/db/schema';
import { grantRole } from '@/server/domains/access/authorize';
import { deleteOwnAccount } from '@/server/domains/identity/deletion';
import { register } from '@/server/domains/identity/service';
import { offerOf } from '@/server/domains/plans/base';
import { confirmByCode, startCard } from '@/server/domains/plans/card';
import { businessUpkeep } from '@/server/domains/plans/clock';
import { answerPlan, askForPlan, keepPlan, readMyPlan } from '@/server/domains/plans/public';
import { acceptClient, clientsOf, endClient, publishClient, receivePayment } from '@/server/domains/plans/team';
import { resetTransactionalData } from '../helpers/database';

/** The card of a business (docs/PLANS-BUSINESS.md): C$0 at the start, and the month by itself when the free days end. */
type Sub = { status: string; trial_end: number; cancel_at_period_end: boolean };
type Bill = { status: string; amount_paid: number; hosted_invoice_url: string; lines: { data: Array<{ period: { start: number; end: number } }> } };
const stripe = { sessions: new Map<string, { status: string; subscription: string | null; email: string; asked: URLSearchParams }>(), subs: new Map<string, Sub>(), bills: new Map<string, Bill>(), down: false, n: 0 };
let mails: Array<{ to: string; subject: string; text: string }> = [];
let mailDown = false;
const answer = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
vi.stubGlobal('fetch', async (input: string | URL | Request, init: RequestInit = {}) => {
  const url = new URL(String(input instanceof Request ? input.url : input));
  if (url.host === 'api.resend.com') {
    if (mailDown) return answer({ message: 'down' }, 500);
    const { to, subject, text } = JSON.parse(String(init.body)) as { to: string | string[]; subject: string; text: string };
    mails.push({ to: String(to), subject, text });
    return answer({ id: 'mail' });
  }
  if (url.host !== 'api.stripe.com') throw new Error(`nobody asked for ${url.host}`);
  if (stripe.down) return answer({ error: { type: 'api_error' } }, 503);
  const [, , what, id, act] = url.pathname.split('/') as [string, string, string, string?, string?];
  const said = new URLSearchParams(String(init.body ?? ''));
  if (what === 'checkout') {
    const key = url.pathname.split('/')[4];
    if (!key) { const name = `cs_test_${String((stripe.n += 1)).padStart(12, '0')}`; stripe.sessions.set(name, { status: 'open', subscription: null, email: 'mirna@example.com', asked: said }); return answer({ id: name, url: `https://checkout.stripe.com/c/${name}` }); }
    const session = stripe.sessions.get(key)!;
    if (url.pathname.endsWith('/expire')) session.status = 'expired';
    return answer({ id: key, status: session.status, subscription: session.subscription, payment_status: 'no_payment_required', customer_details: { email: session.email } });
  }
  if (what === 'invoices') { const bill = stripe.bills.get(url.searchParams.get('subscription')!); return answer({ data: bill ? [bill] : [] }); }
  if (what === 'subscriptions' && id && !act) {
    const sub = stripe.subs.get(id);
    if (!sub) return answer({ error: { type: 'invalid_request_error' } }, 404);
    if (init.method === 'DELETE') sub.status = 'canceled';
    if (said.has('trial_end')) sub.trial_end = Number(said.get('trial_end'));
    if (said.has('cancel_at_period_end')) sub.cancel_at_period_end = said.get('cancel_at_period_end') === 'true';
    return answer({ id, ...sub });
  }
  throw new Error(`Stripe was asked for ${url.pathname}`);
});
/** They write their card and come back. */
function writesCard(): string {
  const [name, session] = [...stripe.sessions].filter(([, { status }]) => status === 'open').at(-1)!;
  const sub = `sub_${name.slice(-12)}`;
  Object.assign(session, { status: 'complete', subscription: sub });
  stripe.subs.set(sub, { status: 'trialing', trial_end: 0, cancel_at_period_end: false });
  return sub;
}
const noon = (day: string) => Date.parse(`${day}T12:00:00-06:00`) / 1000;
const bill = (sub: string, from: string, until: string, status = 'paid') => { stripe.bills.set(sub, { status, amount_paid: status === 'paid' ? 49_000 : 0, hosted_invoice_url: 'https://invoice.stripe.com/i/x', lines: { data: [{ period: { start: noon(from), end: noon(until) } }] } }); };

const context = { networkHash: null, addressHash: 'plans-card-test', deviceFingerprint: null, userAgent: 'vitest' };
const on = (day: string) => new Date(`${day}T12:30:00-06:00`);
const NOW = on('2026-12-28');
let next = 0;
const other = () => ({ name: `Negocio ${(next += 1)}`, what: 'Almuerzos', town: 'Masaya', person: 'Mirna Ruiz', phone: `8${String(2_000_000 + next)}` });
async function member(name: string, role?: string): Promise<string> {
  const { userId } = await register(db(), { email: `card-${crypto.randomUUID()}@example.com`, password: 'a-sufficiently-long-passphrase', displayName: name, locale: 'es', acceptedTerms: true }, context);
  await db().update(users).set({ status: 'active' }).where(eq(users.id, userId));
  if (role) await db().transaction((tx) => grantRole(tx, { userId, roleKey: role as never, grantedBy: null }));
  await db().delete(notifications); mails = [];
  return userId;
}
const as = (userId: string) => ({ userId, status: 'active' as const });
const run = <T,>(work: (tx: Parameters<Parameters<ReturnType<typeof db>['transaction']>[0]>[0]) => Promise<T>) => db().transaction(work);
const kinds = async (userId: string) => (await db().select().from(notifications).where(and(eq(notifications.userId, userId), eq(notifications.category, 'account'))).orderBy(notifications.createdAt)).map(({ type }) => type).filter((type) => type.startsWith('plans.'));
const row = async (id: string) => (await db().select().from(businessClients).where(eq(businessClients.id, id)))[0]!;
const see = async (host: string, id: string, now = NOW) => (await clientsOf(db(), as(host), now)).rows.find((one) => one.id === id)!;
const mine = async (code: string, now = NOW) => (await readMyPlan(db(), code, now))!;
/** Asked, and with the card registered. */
async function registered(host: string, day = NOW): Promise<{ id: string; code: string; sub: string }> {
  const data = other();
  const code = (await run((tx) => askForPlan(tx, data, null))).code!;
  await startCard(db(), code, true, false, day);
  const sub = writesCard();
  expect(await confirmByCode(db(), code, day)).toBe(true);
  const id = (await clientsOf(db(), as(host), day)).rows.find(({ name }) => name === data.name)!.id;
  return { id, code, sub };
}
async function published(host: string, day = NOW) { const one = await registered(host, day); await run((tx) => publishClient(tx, as(host), one.id, '/mercadito/algo', day)); return one; }

beforeEach(async () => {
  Object.assign(process.env, { ROXI_KEY: 'plans-test-key-with-more-than-32-letters-01', STRIPE_SECRET_KEY: 'sk_test_planscard0123456789', EMAIL_PROVIDER: 'resend', RESEND_API_KEY: 're_test_0123456789', EMAIL_FROM: 'Yavaya <hola@example.com>' }); resetServerEnvCache();
  for (const one of [stripe.sessions, stripe.subs, stripe.bills]) one.clear();
  [stripe.down, mailDown, mails] = [false, false, []];
  await db().delete(businessPayments); await db().delete(businessWork); await db().delete(businessClients); await resetTransactionalData();
});
afterAll(async () => { await db().delete(businessPayments); await db().delete(businessClients); for (const name of ['ROXI_KEY', 'STRIPE_SECRET_KEY', 'EMAIL_PROVIDER', 'RESEND_API_KEY', 'EMAIL_FROM']) delete process.env[name]; resetServerEnvCache(); vi.unstubAllGlobals(); await closeDb(); });

describe('registering the card', () => {
  it('needs their yes, says what will be charged, and takes the place only when the card is there', async () => {
    const host = await member('Host', 'business_host');
    const code = (await run((tx) => askForPlan(tx, other(), null))).code!;
    expect((await mine(code)).card.state).toBe('missing');
    await expect(startCard(db(), code, false, false, NOW)).rejects.toMatchObject({ messageKey: 'plans.error.agree' });
    expect(stripe.sessions.size).toBe(0);
    expect(await startCard(db(), code, true, true, NOW)).toContain('https://checkout.stripe.com/');
    const { asked } = [...stripe.sessions.values()][0]!;
    expect(Object.fromEntries(asked)).toMatchObject({ mode: 'subscription', payment_method_collection: 'always', 'subscription_data[trial_period_days]': '30', 'line_items[0][price_data][currency]': 'nio', 'line_items[0][price_data][unit_amount]': '49000', 'line_items[0][price_data][recurring][interval]': 'month' });
    expect(asked.get('custom_text[submit][message]')).toMatch(/C\$\s?0.*30 días gratis.*C\$\s?490 cada mes/);
    // Coming back without having finished takes nothing.
    expect(await confirmByCode(db(), code, NOW)).toBe(false);
    expect((await offerOf(db(), NOW)).left).toBe(50);
    writesCard();
    expect(await confirmByCode(db(), code, NOW)).toBe(true);
    expect((await offerOf(db(), NOW)).left).toBe(49);
    const { rows: [one] } = await clientsOf(db(), as(host), NOW);
    expect(one).toMatchObject({ state: 'accepted', plan: 'founder', priceMinor: 49_000, mayShow: true, todo: 'publish', byCard: true, chargeOn: '2027-01-27' });
    expect(JSON.stringify(await row(one!.id))).not.toContain('mirna@example.com');
    expect(mails).toHaveLength(1);
    expect(mails[0]).toMatchObject({ to: 'mirna@example.com' });
    expect(mails[0]!.text).toMatch(/C\$\s?490 cada mes[\s\S]*\/planes\/mi\//);
    expect(await kinds(host)).toEqual(['plans.asked', 'plans.card']);
    // Twice is the same.
    expect(await confirmByCode(db(), code, NOW)).toBe(true);
    expect(mails).toHaveLength(1);
  });
  it('is finished by the clock when they closed the page', async () => {
    const host = await member('Host', 'business_host');
    const code = (await run((tx) => askForPlan(tx, other(), null))).code!;
    await startCard(db(), code, true, false, NOW); writesCard();
    expect((await businessUpkeep(db(), NOW)).registered).toBe(1);
    expect((await clientsOf(db(), as(host), NOW)).rows[0]!.state).toBe('accepted');
  });
  it('never leaves two pages open, and one that ran out can be opened again', async () => {
    const code = (await run((tx) => askForPlan(tx, other(), null))).code!;
    await startCard(db(), code, true, false, NOW); await startCard(db(), code, true, false, NOW);
    expect([...stripe.sessions.values()].map(({ status }) => status)).toEqual(['expired', 'open']);
    [...stripe.sessions.values()][1]!.status = 'expired';
    await businessUpkeep(db(), NOW);
    expect((await mine(code)).card.state).toBe('missing');
    expect(await startCard(db(), code, true, false, NOW)).toContain('checkout');
  });
  it('is the only way to a founder place, and nobody of the team can take the money by hand too', async () => {
    const host = await member('Host', 'business_host');
    const data = other(); await run((tx) => askForPlan(tx, data, null));
    const id = (await clientsOf(db(), as(host), NOW)).rows[0]!.id;
    expect((await see(host, id)).todo).toBe('card');
    await expect(run((tx) => acceptClient(tx, as(host), id, { plan: 'founder', mayShow: false }, NOW))).rejects.toMatchObject({ messageKey: 'plans.error.needs_card' });
    const one = await published(host);
    await expect(run((tx) => receivePayment(tx, as(host), one.id, 'cash', NOW))).rejects.toMatchObject({ messageKey: 'plans.error.by_card' });
  });
  it('says so when the page of the cards does not answer, and closes with the promotion', async () => {
    const code = (await run((tx) => askForPlan(tx, other(), null))).code!;
    stripe.down = true;
    await expect(startCard(db(), code, true, false, NOW)).rejects.toMatchObject({ messageKey: 'plans.error.card' });
    stripe.down = false;
    await expect(startCard(db(), code, true, false, on('2027-02-01'))).rejects.toMatchObject({ messageKey: 'plans.error.no_places' });
  });
});

describe('the free days with a card', () => {
  it('begin when the page is published, and the first charge is the day after the last one', async () => {
    const host = await member('Host', 'business_host');
    const one = await registered(host);
    await run((tx) => publishClient(tx, as(host), one.id, '/mercadito/algo', on('2027-01-04')));
    expect(await mine(one.code, on('2027-01-04'))).toMatchObject({ state: 'free', freeUntil: '2027-02-02', answer: 'yes', card: { state: 'on', chargeOn: '2027-02-03' } });
    expect(stripe.subs.get(one.sub)!.trial_end).toBe(noon('2027-02-03'));
  });
  it('are not lost while their page is being made: the charge waits', async () => {
    const host = await member('Host', 'business_host');
    const one = await registered(host);
    expect((await businessUpkeep(db(), on('2027-01-15'))).moved).toBe(0);
    expect((await businessUpkeep(db(), on('2027-01-18'))).moved).toBe(1);
    expect(stripe.subs.get(one.sub)!.trial_end).toBe(noon('2027-02-17'));
    expect((await row(one.id)).chargeOn).toBe('2027-02-17');
  });
  it('do not begin if the payment company does not answer: nothing is half done', async () => {
    const host = await member('Host', 'business_host');
    const one = await registered(host);
    stripe.down = true;
    await expect(run((tx) => publishClient(tx, as(host), one.id, '/mercadito/algo', NOW))).rejects.toMatchObject({ messageKey: 'plans.error.card' });
    expect((await row(one.id)).state).toBe('accepted');
  });
  it('bring one e-mail with the date, more than a week before, and nobody is asked', async () => {
    const host = await member('Host', 'business_host');
    const one = await published(host);
    await db().delete(notifications); mails = [];
    expect((await businessUpkeep(db(), on('2027-01-18'))).warned).toBe(0);
    expect((await businessUpkeep(db(), on('2027-01-19'))).warned).toBe(1);
    expect((await businessUpkeep(db(), on('2027-01-21'))).warned).toBe(0);
    expect(mails.map(({ subject }) => subject)).toEqual(['El 27 de enero de 2027 se cobra tu primer mes de Yavaya']);
    expect(mails[0]!.text).toMatch(/cancela antes de esa fecha/);
    expect(await kinds(host)).toEqual([]);
    expect((await see(host, one.id, on('2027-01-22'))).todo).toBe('work');
  });
  it('tell the team when that e-mail cannot go out', async () => {
    const host = await member('Host', 'business_host');
    await published(host); await db().delete(notifications); mailDown = true;
    await businessUpkeep(db(), on('2027-01-19')); expect(await kinds(host)).toEqual([]);
    await businessUpkeep(db(), on('2027-01-20')); await businessUpkeep(db(), on('2027-01-21')); expect(await kinds(host)).toEqual(['plans.warn']);
    mailDown = false; expect((await businessUpkeep(db(), on('2027-01-21'))).warned).toBe(1);
  });
});

describe('the charge', () => {
  it('is written once a month with its receipt, and only when it was really paid', async () => {
    const host = await member('Host', 'business_host');
    const one = await published(host); mails = [];
    // Active at once, and paid an hour later.
    Object.assign(stripe.subs.get(one.sub)!, { status: 'active' }); bill(one.sub, '2027-01-27', '2027-02-27', 'draft');
    expect((await businessUpkeep(db(), on('2027-01-27'))).charged).toBe(0);
    expect((await mine(one.code, on('2027-01-27'))).state).toBe('free');
    bill(one.sub, '2027-01-27', '2027-02-27');
    expect((await businessUpkeep(db(), on('2027-01-27'))).charged).toBe(1);
    expect((await businessUpkeep(db(), on('2027-01-27'))).charged).toBe(0);
    expect(await mine(one.code, on('2027-01-28'))).toMatchObject({ state: 'paying', paidUntil: '2027-02-26', priceUntil: '2028-01-26', card: { state: 'on', chargeOn: '2027-02-27' }, receipts: [{ amountMinor: 49_000, method: 'card', from: '2027-01-27', until: '2027-02-26' }] });
    expect(mails.map(({ subject }) => subject)).toEqual([expect.stringMatching(/Se cobraron C\$\s?490/)]);
    // The month after. The bill of January is still the last one for a moment.
    expect((await businessUpkeep(db(), on('2027-02-27'))).charged).toBe(0);
    bill(one.sub, '2027-02-27', '2027-03-27');
    expect((await businessUpkeep(db(), on('2027-02-27'))).charged).toBe(1);
    expect((await mine(one.code, on('2027-02-28'))).receipts).toHaveLength(2);
    // Nobody has to collect, and the plan does not stop by itself.
    expect((await see(host, one.id, on('2027-02-28'))).todo).toBe('work');
  });
  it('that does not go through is told, can be paid with another card, and after some days ends owing nothing', async () => {
    const host = await member('Host', 'business_host');
    const one = await published(host); await db().delete(notifications); mails = [];
    Object.assign(stripe.subs.get(one.sub)!, { status: 'past_due' }); bill(one.sub, '2027-01-27', '2027-02-27', 'open');
    expect((await businessUpkeep(db(), on('2027-01-27'))).troubled).toBe(1);
    expect((await businessUpkeep(db(), on('2027-01-28'))).troubled).toBe(0);
    expect(await kinds(host)).toEqual(['plans.trouble']);
    expect(mails[0]!.text).toContain('https://invoice.stripe.com/i/x');
    expect((await mine(one.code, on('2027-01-28'))).card.state).toBe('trouble');
    expect((await see(host, one.id, on('2027-01-28'))).todo).toBe('trouble');
    // With another card it goes on.
    Object.assign(stripe.subs.get(one.sub)!, { status: 'active' }); bill(one.sub, '2027-01-27', '2027-02-27');
    expect((await businessUpkeep(db(), on('2027-01-29'))).charged).toBe(1);
    expect(await mine(one.code, on('2027-01-29'))).toMatchObject({ state: 'paying', card: { state: 'on' } });
    // The next one never goes through.
    Object.assign(stripe.subs.get(one.sub)!, { status: 'past_due' }); bill(one.sub, '2027-02-27', '2027-03-27', 'open');
    await businessUpkeep(db(), on('2027-02-27')); await businessUpkeep(db(), on('2027-03-09'));
    expect((await mine(one.code, on('2027-03-09'))).state).toBe('paying');
    await businessUpkeep(db(), on('2027-03-10'));
    expect((await mine(one.code, on('2027-03-10'))).state).toBe('ended');
    expect(stripe.subs.get(one.sub)!.status).toBe('canceled');
  });
});

describe('cancelling', () => {
  it('in the free days stops the charge there and then, and can be taken back', async () => {
    const host = await member('Host', 'business_host');
    const one = await published(host); await db().delete(notifications);
    await run((tx) => answerPlan(tx, one.code, 'no', on('2027-01-10')));
    expect(stripe.subs.get(one.sub)!.cancel_at_period_end).toBe(true);
    await run((tx) => answerPlan(tx, one.code, 'yes', on('2027-01-11')));
    expect(stripe.subs.get(one.sub)!.cancel_at_period_end).toBe(false);
    await run((tx) => answerPlan(tx, one.code, 'no', on('2027-01-12')));
    mails = [];
    expect((await businessUpkeep(db(), on('2027-01-26'))).ended).toBe(0);
    expect(mails).toEqual([]);
    await businessUpkeep(db(), new Date('2027-01-27T00:10:00-06:00')); await businessUpkeep(db(), new Date('2027-01-27T00:25:00-06:00'));
    expect(await mine(one.code, on('2027-01-27'))).toMatchObject({ state: 'ended', receipts: [] });
    expect(stripe.subs.get(one.sub)!.status).toBe('canceled');
    expect((await offerOf(db(), on('2027-01-27'))).left).toBe(50);
  });
  it('is not said to be done when it was not', async () => {
    const host = await member('Host', 'business_host');
    const one = await published(host);
    stripe.down = true;
    await expect(run((tx) => answerPlan(tx, one.code, 'no', on('2027-01-10')))).rejects.toMatchObject({ messageKey: 'plans.error.card' });
    expect((await mine(one.code)).answer).toBe('yes');
  });
  it('before the page is made ends it at once; and whoever leaves in any other way is not charged either', async () => {
    const [host, ana] = [await member('Host', 'business_host'), await member('Ana')];
    const [early, left, closed] = [await registered(host), await published(host), await published(host)];
    await run((tx) => answerPlan(tx, early.code, 'no', NOW));
    expect((await mine(early.code)).state).toBe('ended');
    await run((tx) => endClient(tx, as(host), left.id, NOW));
    await run((tx) => keepPlan(tx, closed.code, ana, NOW)); await run((tx) => keepPlan(tx, closed.code, host, NOW));
    expect((await row(closed.id)).ownerUserId).toBe(ana);
    await deleteOwnAccount(db(), { userId: ana });
    expect((await businessUpkeep(db(), NOW)).stopped).toBe(3);
    expect([early, left, closed].map(({ sub }) => stripe.subs.get(sub)!.status)).toEqual(['canceled', 'canceled', 'canceled']);
    expect((await row(closed.id)).emailSealed).toBeNull();
  });
  it('is tried until the payment company has heard it, and nothing is erased before', async () => {
    const host = await member('Host', 'business_host');
    const one = await registered(host);
    await run((tx) => endClient(tx, as(host), one.id, NOW));
    stripe.down = true;
    await businessUpkeep(db(), on('2027-06-01'));
    expect((await row(one.id)).cardSubscription).toBe(one.sub);
    stripe.down = false;
    await businessUpkeep(db(), on('2027-06-01')); await businessUpkeep(db(), on('2027-06-01'));
    expect(stripe.subs.get(one.sub)!.status).toBe('canceled');
    expect(await db().select().from(businessClients)).toHaveLength(0);
  });
});
