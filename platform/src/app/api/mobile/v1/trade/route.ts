import { forMember } from '../member';
import { db } from '@/server/db/client';
import { requestContext, userAgentHash } from '@/server/auth/context';
import { errors } from '@/server/errors';
import { users } from '@/server/db/schema';
import { eq } from 'drizzle-orm';
import { getWhatsapp, setWhatsapp } from '@/server/domains/mercadito/service';
import { normalizeWhatsapp } from '@/server/domains/mercadito/rules';
import { active } from '@/server/domains/trade/service';
import { fail } from '@/server/domains/trade/rules';
import { readTrade, writeTrade } from '@/server/domains/trade/http';

export const dynamic = 'force-dynamic';
export const GET = forMember(({ userId, request }) => readTrade(userId, request));
export const POST = forMember(async ({ userId, request, body }) => {
  if (body.action !== 'connect') return writeTrade(userId, request, body);
  const phoneE164 = typeof body.phone === 'string' && body.phone.length <= 32 ? normalizeWhatsapp(body.phone) : null;
  if (!phoneE164) throw errors.validation('mercadito.error.whatsapp');
  const audit = { ipHash: (await requestContext()).addressHash, userAgentHash: await userAgentHash() };
  await db().transaction(async (tx) => {
    await tx.select({ id: users.id }).from(users).where(eq(users.id, userId)).for('update');
    await active(tx, userId);
    if (await getWhatsapp(tx, userId)) fail('stale');
    await setWhatsapp(tx, { userId, phoneE164, audit });
  });
  return {};
});
