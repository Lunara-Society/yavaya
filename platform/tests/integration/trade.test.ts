import { afterAll, beforeAll, it, expect } from 'vitest';
import { eq } from 'drizzle-orm';
import sharp from 'sharp';
import { db } from '@/server/db/client';
import {
  locations,
  users,
  userProfiles,
  userBlocks,
  tradeQuotes,
  tradeEvents,
  wantedRequests,
  mercaditoListings,
} from '@/server/db/schema';
import { deleteOwnAccount } from '@/server/domains/identity/deletion';
import { register } from '@/server/domains/identity/service';
import { listNotifications } from '@/server/domains/notifications/service';
import { tradeBoard, guestQuote } from '@/server/domains/trade/views';
import { tradeCommand as run } from '@/server/domains/trade/service';
import { results, track } from '@/server/domains/trade/results';
import { parseCommand, DAY } from '@/server/domains/trade/rules';
import { useMediaStorageForTests } from '@/server/domains/media/storage';
import { readActiveImage } from '@/server/domains/media/service';
import { MemoryStorage } from '../helpers/memory-storage';
import { resetTransactionalData } from '../helpers/database';

const context = { networkHash: null, addressHash: 'trade-test', deviceFingerprint: null, userAgent: 'vitest' };
async function member(displayName: string) {
  const { userId } = await register(
    db(),
    {
      email: crypto.randomUUID() + '@example.com',
      password: 'a-sufficiently-long-passphrase',
      displayName,
      locale: 'es',
      acceptedTerms: true,
    },
    context,
  );
  await db().update(users).set({ status: 'active' }).where(eq(users.id, userId));
  await db()
    .insert(userProfiles)
    .values({ userId, whatsappE164: '+50588883333' })
    .onConflictDoUpdate({ target: userProfiles.userId, set: { whatsappE164: '+50588883333' } });
  return userId;
}
const store = new MemoryStorage();
let seller: string, buyer: string, other: string, locationId: string;
const title = 'Refrigeradora de dos puertas';
const request = () => ({
  id: crypto.randomUUID(),
  action: 'publish',
  title,
  locationId,
  category: 'home',
  currency: 'NIO',
  budget: '5,000',
  days: 7,
});
const offer = (requestId?: string) => ({
  action: 'quote',
  id: crypto.randomUUID(),
  requestId,
  title,
  days: 7,
  currency: 'NIO',
  delivery: new Date(Date.now() + 5 * DAY).toISOString().slice(0, 10),
  lines: [
    { name: 'Refri', kind: 'product', quantity: 1, price: '4,000.50' },
    { name: 'Transporte', kind: 'labor', quantity: 2, price: '120,25' },
  ],
});
const board = (actor: string) => tradeBoard(actor, new URLSearchParams());
const report = () => results(seller, new URLSearchParams());
const act = (action: string, id: string, token?: string) => ({ action, id, revision: 1, token });
beforeAll(async () => {
  await resetTransactionalData();
  useMediaStorageForTests(store);
  seller = await member('Tienda');
  buyer = await member('Comprador');
  other = await member('Alternativa');
  locationId = (await db().select({ id: locations.id }).from(locations).where(eq(locations.code, 'ca.ni.mn.managua')))[0]!.id;
});
afterAll(() => useMediaStorageForTests(null));

it('validates budget, dates, consent, contacts and currency on the server', async () => {
  expect(() => parseCommand({ ...request(), title: 'Escribime al 8888-3333' })).toThrow('trade.contact');
  expect(() => parseCommand({ ...request(), budget: '23,7,2' })).toThrow();
  await expect(run(null, request())).rejects.toThrow();
  await expect(run(buyer, { ...request(), currency: 'HNL' })).rejects.toThrow('trade.town');
  await expect(run(seller, { ...offer(), delivery: '2021-01-01' })).rejects.toThrow('trade.date');
  await expect(run(seller, { ...offer(), lines: [] })).rejects.toThrow();
});
it('keeps the buyer private, respects blocks and compares private offers with photos and reputation', async () => {
  const r = request();
  await run(buyer, r);
  const item = (await board(seller)).requests.find((v) => v.id === r.id)!;
  expect(item.budgetMinor).toBe(500000);
  expect(JSON.stringify(item)).not.toContain(buyer);
  expect(JSON.stringify(item)).not.toContain('88883333');
  await expect(run(buyer, offer(r.id))).rejects.toThrow();
  await db().insert(userBlocks).values({ blockerUserId: buyer, blockedUserId: other });
  expect((await board(other)).requests.some((v) => v.id === r.id)).toBe(false);
  await expect(run(other, offer(r.id))).rejects.toThrow();
  await db().delete(userBlocks).where(eq(userBlocks.blockerUserId, buyer));
  const q = offer(r.id);
  const photo = await sharp({ create: { width: 220, height: 220, channels: 3, background: '#347332' } })
    .png()
    .toBuffer();
  await run(seller, q, [photo]);
  await expect(run(seller, offer(r.id))).rejects.toThrow('trade.stale');
  const [saved] = await db().select().from(tradeQuotes).where(eq(tradeQuotes.id, q.id));
  expect(await readActiveImage(db(), saved!.photos[0]!)).toBeNull();
  expect((await board(other)).offers).toHaveLength(0);
  const first = (await board(buyer)).offers[0]!;
  expect(first).toMatchObject({ whatsapp: null, share: null, name: 'Tienda', totalMinor: 424100 });
  expect(first.photos).toHaveLength(1);
  expect((await listNotifications(db(), buyer, 20)).some((v) => v.titleKey === 'trade.offer')).toBe(true);
  await expect(run(other, act('accept', q.id))).rejects.toThrow('trade.access');
  await expect(run(other, { action: 'close', id: r.id })).rejects.toThrow('trade.access');
  const second = offer(r.id);
  await run(other, second);
  const race = await Promise.allSettled([run(buyer, act('accept', q.id)), run(buyer, act('accept', second.id))]);
  expect(race.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
  const accepted = await board(buyer);
  expect(accepted.offers.map((v) => v.state).sort()).toEqual(['accepted', 'declined']);
  expect(accepted.offers.find((v) => v.state === 'accepted')?.whatsapp).toContain('wa.me');
  expect(accepted.requests[0]?.open).toBe(false);
  expect((await report()).sales).toBe(0);
});
it('guest link, negotiated revision, accepted work, signed-in receipt and exact accounting', async () => {
  const q = offer();
  await run(seller, q);
  const share = async () =>
    (await board(seller)).offers
      .find((v) => v.id === q.id)!
      .share!.split('/')
      .at(-1)!;
  const first = await share();
  expect((await guestQuote(null, first)).whatsapp).toBeNull();
  await expect(guestQuote(null, first + 'x')).rejects.toThrow();
  await expect(run(seller, act('accept', q.id, first))).rejects.toThrow();
  await expect(run(null, act('accept', crypto.randomUUID(), first))).rejects.toThrow();
  await run(null, { ...act('negotiate', q.id, first), feedback: '¿Incluís el transporte?' });
  await run(seller, { ...q, revision: 1, description: 'Incluye transporte' });
  await expect(guestQuote(null, first)).rejects.toThrow();
  const token = await share();
  await expect(run(null, act('accept', q.id, token))).rejects.toThrow();
  await run(null, { ...act('accept', q.id, token), revision: 2 });
  await run(seller, { ...act('schedule', q.id), when: new Date(Date.now() + DAY).toISOString(), revision: 2 });
  expect((await guestQuote(null, token)).state).toBe('scheduled');
  await run(seller, { ...act('deliver', q.id), revision: 2 });
  expect((await report()).revenue).toEqual([]);
  await expect(run(seller, { ...act('confirm', q.id, token), revision: 2 })).rejects.toThrow();
  await expect(run(null, { ...act('confirm', q.id, token), revision: 2 })).rejects.toThrow();
  await run(buyer, { ...act('confirm', q.id, token), revision: 2 });
  await expect(run(buyer, { ...act('confirm', q.id, token), revision: 2 })).rejects.toThrow();
  expect((await report()).revenue).toEqual([{ currency: 'NIO', minor: 424100 }]);
  await expect(guestQuote(other, token)).rejects.toThrow();
});
it('keeps clicks separate from sales and excludes self views and refreshes', async () => {
  const subject = crypto.randomUUID();
  await db().insert(mercaditoListings).values({
    id: subject,
    title,
    locationId,
    description: title,
    sellerUserId: seller,
    priceMinor: 100,
    currencyCode: 'NIO',
    condition: 'used',
    category: 'home',
  });
  await track(seller, { kind: 'profile', subject: seller });
  await track(buyer, { kind: 'profile', subject: seller });
  await track(buyer, { kind: 'view', subject });
  await track(buyer, { kind: 'view', subject });
  await track(buyer, { kind: 'whatsapp', subject });
  await track(other, { kind: 'view', subject });
  expect(await report()).toMatchObject({ views: 2, profile: 1, whatsapp: 1, sales: 1, repeat: 0 });
  expect((await results(other, new URLSearchParams())).sales).toBe(0);
});
it('sellers can revoke a quote and buyers can close requests, including with pending offers', async () => {
  const q = offer();
  await run(seller, q);
  const link = (await board(seller)).offers.find((v) => v.id === q.id)!.share!;
  await run(seller, act('withdraw', q.id));
  await expect(guestQuote(null, link.split('/').at(-1)!)).rejects.toThrow();
  const r = request();
  await run(buyer, r);
  const response = offer(r.id);
  await run(seller, response);
  await run(buyer, { action: 'close', id: r.id });
  await expect(run(buyer, act('accept', response.id))).rejects.toThrow();
});
it('expires a counteroffer along with its link and prevents silent revival', async () => {
  const q = offer();
  await run(seller, q);
  const token = (await board(seller)).offers
    .find((v) => v.id === q.id)!
    .share!.split('/')
    .at(-1)!;
  await run(null, { ...act('negotiate', q.id, token), feedback: '¿Podés cambiar el plazo?' });
  await db()
    .update(tradeQuotes)
    .set({ expiresAt: new Date(Date.now() - DAY) })
    .where(eq(tradeQuotes.id, q.id));
  await expect(guestQuote(null, token)).rejects.toThrow();
  await expect(run(seller, { ...q, revision: 1 })).rejects.toThrow('trade.expired');
  expect((await board(seller)).offers.find((v) => v.id === q.id)).toMatchObject({ expired: true, share: null });
});
it('keeps currencies apart, counts returning buyers and rejects dates beyond the agreement', async () => {
  const q = { ...offer(), currency: 'USD' };
  await run(seller, q);
  const token = (await board(seller)).offers
    .find((v) => v.id === q.id)!
    .share!.split('/')
    .at(-1)!;
  await run(buyer, act('accept', q.id, token));
  await expect(run(seller, { ...act('schedule', q.id), when: new Date(Date.now() + 7 * DAY).toISOString() })).rejects.toThrow(
    'trade.date',
  );
  await run(seller, act('deliver', q.id));
  await run(buyer, act('confirm', q.id));
  const details = await report();
  expect(details.repeat).toBe(1);
  expect(details.sales).toBe(2);
  expect(details.revenue).toEqual(
    expect.arrayContaining([
      { currency: 'NIO', minor: 424100 },
      { currency: 'USD', minor: 424100 },
    ]),
  );
  expect(details.top.find((i) => i.name === 'refri')?.quantity).toBe(2);
});
it('shows demand only after three distinct local buyers, excluding the owner and small prior periods', async () => {
  const town = new URLSearchParams({ town: locationId, days: '7' });
  const demand = async () => (await results(seller, town)).demand.find((v) => v.category === 'services');
  for (const user of [seller, buyer, buyer, other]) await run(user, { ...request(), category: 'services' });
  expect(await demand()).toBeUndefined();
  await run(await member('Otra persona'), { ...request(), category: 'services' });
  expect(await demand()).toMatchObject({ current: 4, previous: null });
});
it('account removal clears requests, private responses, signed photos and seller metrics', async () => {
  const leaving = await member('Cuenta temporal');
  const r = request();
  await run(leaving, r);
  const q = offer(r.id);
  const photo = await sharp({ create: { width: 220, height: 220, channels: 3, background: '#234234' } })
    .png()
    .toBuffer();
  await run(other, q, [photo]);
  const [stored] = await db().select().from(tradeQuotes).where(eq(tradeQuotes.id, q.id));
  const photoId = stored!.photos[0]!;
  expect(await readActiveImage(db(), photoId, { allowPrivate: true })).toBeTruthy();
  const standalone = offer();
  await run(leaving, standalone);
  const token = (await board(leaving)).offers
    .find((v) => v.id === standalone.id)!
    .share!.split('/')
    .at(-1)!;
  await track(buyer, { kind: 'profile', subject: leaving });
  const removed = await db().transaction((tx) => deleteOwnAccount(tx, { userId: leaving }));
  expect(removed).toHaveLength(1);
  expect(await readActiveImage(db(), photoId, { allowPrivate: true })).toBeNull();
  expect(await db().select().from(tradeQuotes).where(eq(tradeQuotes.id, q.id))).toEqual([]);
  expect(await db().select().from(tradeQuotes).where(eq(tradeQuotes.id, standalone.id))).toEqual([]);
  expect(await db().select().from(wantedRequests).where(eq(wantedRequests.id, r.id))).toEqual([]);
  expect(await db().select().from(tradeEvents).where(eq(tradeEvents.sellerId, leaving))).toEqual([]);
  await expect(guestQuote(null, token)).rejects.toThrow();
});
