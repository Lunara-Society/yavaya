import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { closeDb, db } from '@/server/db/client';
import { auditEvents, users } from '@/server/db/schema';
import { grantRole } from '@/server/domains/access/authorize';
import { alphaAccessAllowed, alphaAccessRevoked, changeAlphaAccess } from '@/server/domains/access/alpha';
import { register } from '@/server/domains/identity/service';
import { createSession, validateSession } from '@/server/auth/session';
import { GET as alphaCheck } from '@/app/api/mobile/v1/alpha/access/route';
import { GET as legacySessionCheck } from '@/app/api/mobile/v1/auth/session/route';
import { resetTransactionalData } from '../helpers/database';

async function member(verified = true) {
  const email = `alpha-${crypto.randomUUID()}@example.com`;
  const { userId } = await register(db(), {
    email, password: 'a-sufficiently-long-passphrase', displayName: 'Alpha Member', locale: 'es', acceptedTerms: true,
  }, { networkHash: null, addressHash: 'alpha-test', deviceFingerprint: null, userAgent: 'vitest' });
  if (verified) await db().update(users).set({ status: 'active', emailVerifiedAt: new Date() }).where(eq(users.id, userId));
  return { email, actor: { userId, status: verified ? 'active' : 'pending_verification' } };
}
async function admin() {
  const owner = await member();
  await db().transaction(tx => grantRole(tx, { userId: owner.actor.userId, roleKey: 'admin', grantedBy: null }));
  return owner;
}
beforeEach(async () => { await resetTransactionalData(); });
afterAll(async () => { await closeDb(); });

describe('Closed Alpha', () => {
  it('denies anonymous, unlisted or unverified members; administrator retains access', async () => {
    const owner = await admin();
    const ordinary = await member();
    const unverified = await member(false);
    expect(await alphaAccessAllowed(db(), null)).toBe(false);
    expect(await alphaAccessAllowed(db(), ordinary.actor)).toBe(false);
    expect(await alphaAccessAllowed(db(), owner.actor)).toBe(true);
    expect(await alphaAccessAllowed(db(), {...owner.actor, status:'suspended'})).toBe(false);
    expect(await db().transaction(tx => changeAlphaAccess(tx, owner.actor, unverified.email, true))).toBe('unverified');
    expect(await db().transaction(tx => changeAlphaAccess(tx, owner.actor, owner.email, false))).toBe('administrator');
  });

  it('authorizes and revokes only the selected verified member, with audit, without deleting web sessions', async () => {
    const owner = await admin();
    const a = await member(), b = await member();
    const oldSession = await db().transaction(tx => createSession(tx, { userId:a.actor.userId, remember:true }));
    for (const person of [a,b]) {
      expect(await db().transaction(tx => changeAlphaAccess(tx, owner.actor, person.email, true))).toBe('saved');
      expect(await alphaAccessAllowed(db(), person.actor)).toBe(true);
    }
    expect(await db().transaction(tx => changeAlphaAccess(tx, owner.actor, a.email, false))).toBe('saved');
    expect(await alphaAccessAllowed(db(), a.actor)).toBe(false);
    expect(await alphaAccessRevoked(db(), a.actor.userId)).toBe(true);
    expect(await alphaAccessAllowed(db(), b.actor)).toBe(true);
    expect(await alphaAccessRevoked(db(), b.actor.userId)).toBe(false);
    expect(await alphaAccessAllowed(db(), owner.actor)).toBe(true);
    expect(await validateSession(db(), oldSession.token)).not.toBeNull();
    const events = await db().select().from(auditEvents).where(eq(auditEvents.action, 'platform.setting_changed'));
    expect(events.filter(event => event.subjectId?.endsWith(a.actor.userId))).toHaveLength(2);
    expect(await db().transaction(tx => changeAlphaAccess(tx, owner.actor, a.email, true))).toBe('saved');
    expect(await alphaAccessAllowed(db(), a.actor)).toBe(true);
    expect(await alphaAccessRevoked(db(), a.actor.userId)).toBe(false);
  });

  it('the startup endpoint uses the bearer session, fails closed and does not expose other members', async () => {
    const owner = await admin();
    const a = await member(), b = await member();
    const session = await db().transaction(tx => createSession(tx, { userId:a.actor.userId, remember:true }));
    const target = 'https://yavaya.lat/api/mobile/v1/alpha/access?userId=' + b.actor.userId;
    const withoutBearer = await alphaCheck(new Request(target, { headers:{cookie:'yavaya_session=' + session.token} }));
    expect(withoutBearer.status).toBe(401);
    expect(await withoutBearer.json()).toEqual({allowed:false});
    const check = () => alphaCheck(new Request(target, {headers:{authorization:'Bearer '+session.token}}));
    expect((await check()).status).toBe(403);
    await db().transaction(tx => changeAlphaAccess(tx, owner.actor, a.email, true));
    const granted = await check();
    expect(granted.status).toBe(200);
    expect(granted.headers.get('cache-control')).toContain('no-store');
    expect(await granted.json()).toEqual({allowed:true});
    await db().transaction(tx => changeAlphaAccess(tx, owner.actor, a.email, false));
    expect((await check()).status).toBe(403);
    const legacy = await legacySessionCheck(new Request('https://yavaya.lat/api/mobile/v1/auth/session', {headers:{authorization:'Bearer '+session.token}}));
    expect(legacy.status).toBe(403);
    expect(await legacy.json()).toEqual({ signedIn: false, alphaAccessEnded: true });
    expect(await validateSession(db(), session.token)).not.toBeNull();
  });

  it('refuses an ordinary member changing their own or another member’s grant', async () => {
    const ordinary = await member();
    const target = await member();
    await expect(db().transaction(tx => changeAlphaAccess(tx, ordinary.actor, ordinary.email, true))).rejects.toThrow();
    await expect(db().transaction(tx => changeAlphaAccess(tx, ordinary.actor, target.email, false))).rejects.toThrow();
    expect(await alphaAccessRevoked(db(), target.actor.userId)).toBe(false);
  });
});
