import { createDecipheriv, createECDH, createPublicKey, hkdfSync, verify } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { isPhone, LONGEST_PUSH, newKeys, ring, sealFor, signedBy } from '@/server/domains/alerts/web-push';

const phone = { endpoint: 'https://fcm.googleapis.com/fcm/send/abc', p256dh: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', auth: 'BTBZMqHH6r4Tts7J_aSIgg' };

/** What the browser does with it. */
function open(body: Buffer, mine: { privateKey: string; publicKey: string }, auth: string): string {
  const [salt, theirs, sealed] = [body.subarray(0, 16), body.subarray(21, 86), body.subarray(86)];
  const pair = createECDH('prime256v1');
  pair.setPrivateKey(Buffer.from(mine.privateKey, 'base64url'));
  const shared = Buffer.from(hkdfSync('sha256', pair.computeSecret(theirs), Buffer.from(auth, 'base64url'), Buffer.concat([Buffer.from('WebPush: info\0'), Buffer.from(mine.publicKey, 'base64url'), theirs]), 32));
  const opened = createDecipheriv('aes-128-gcm', Buffer.from(hkdfSync('sha256', shared, salt, Buffer.from('Content-Encoding: aes128gcm\0'), 16)), Buffer.from(hkdfSync('sha256', shared, salt, Buffer.from('Content-Encoding: nonce\0'), 12)));
  opened.setAuthTag(sealed.subarray(-16));
  const plain = Buffer.concat([opened.update(sealed.subarray(0, -16)), opened.final()]);
  expect(plain[plain.length - 1]).toBe(2);
  return plain.subarray(0, -1).toString('utf8');
}

describe('ringing a phone', () => {
  it('seals exactly like the example of RFC 8291, appendix A', () => {
    const body = sealFor(phone, 'When I grow up, I want to be a watermelon', { salt: Buffer.from('DGv6ra1nlYgDCS1FRnbzlw', 'base64url'), keys: { privateKey: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw', publicKey: '' } });
    expect(body.toString('base64url')).toBe('DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN');
  });
  it('is opened only by that browser, accents and all', () => {
    const mine = newKeys();
    const body = sealFor({ p256dh: mine.publicKey, auth: phone.auth }, '«Pagar la luz», ¡ahora! 💡');
    expect(open(body, mine, phone.auth)).toBe('«Pagar la luz», ¡ahora! 💡');
    expect(() => open(body, newKeys(), phone.auth)).toThrow();
    expect(() => sealFor(phone, 'a'.repeat(LONGEST_PUSH + 1))).toThrow();
  });
  it('makes keys of the right size every time', () => {
    for (let i = 0; i < 1000; i += 1) {
      const { publicKey, privateKey } = newKeys();
      expect([Buffer.from(publicKey, 'base64url').length, Buffer.from(privateKey, 'base64url').length]).toEqual([65, 32]);
      const again = createECDH('prime256v1');
      again.setPrivateKey(Buffer.from(privateKey, 'base64url'));
      expect(again.getPublicKey('base64url', 'uncompressed')).toBe(publicKey);
    }
  });
  it('signs for that service, for less than a day', () => {
    const keys = newKeys();
    const signed = signedBy(keys, phone.endpoint, 'https://yavaya.lat', 1_000_000_000_000);
    const [, token, k] = signed.match(/^vapid t=(.+), k=(.+)$/)!;
    const [head, claims, signature] = token!.split('.');
    expect(k).toBe(keys.publicKey);
    expect(JSON.parse(Buffer.from(claims!, 'base64url').toString())).toEqual({ aud: 'https://fcm.googleapis.com', exp: 1_000_000_000 + 12 * 3600, sub: 'https://yavaya.lat' });
    const point = Buffer.from(keys.publicKey, 'base64url');
    const key = createPublicKey({ format: 'jwk', key: { kty: 'EC', crv: 'P-256', x: point.subarray(1, 33).toString('base64url'), y: point.subarray(33).toString('base64url') } });
    expect(verify('sha256', Buffer.from(`${head}.${claims}`), { key, dsaEncoding: 'ieee-p1363' }, Buffer.from(signature!, 'base64url'))).toBe(true);
  });
  it('calls only the message services of the browsers', () => {
    const at = (endpoint: string) => isPhone({ ...phone, endpoint });
    for (const good of [phone.endpoint, 'https://updates.push.services.mozilla.com/wpush/v2/x', 'https://web.push.apple.com/x', 'https://wns2-by3p.notify.windows.com/w/?token=x']) expect(at(good), good).toBe(true);
    for (const bad of ['http://fcm.googleapis.com/x', 'https://127.0.0.1/x', 'https://fcm.googleapis.com.evil.com/x', 'https://evilgoogleapis.com/x', 'https://postgres.railway.internal/x', 'https://fcm.googleapis.com:8080/x', 'https://a@fcm.googleapis.com/x', 'not an address', '']) expect(at(bad), bad).toBe(false);
    expect(isPhone({ ...phone, p256dh: 'short' })).toBe(false);
    expect(isPhone(null)).toBe(false);
  });
  it('knows when a phone is gone and when to try later', async () => {
    const keys = newKeys();
    const answer = (status: number) => vi.fn(async () => new Response(null, { status })) as unknown as typeof fetch;
    const how = { keepFor: 60, now: true };
    const ok = answer(201);
    expect(await ring(phone, 'hola', keys, 'https://yavaya.lat', how, ok)).toBe('rang');
    const [address, sent] = (ok as unknown as ReturnType<typeof vi.fn>).mock.calls[0] as [string, RequestInit];
    expect(address).toBe(phone.endpoint);
    expect(sent.headers).toMatchObject({ 'content-encoding': 'aes128gcm', ttl: '60', urgency: 'high' });
    expect(sent.redirect).toBe('error');
    expect(await ring(phone, 'hola', keys, 'https://yavaya.lat', how, answer(410))).toBe('gone');
    expect(await ring(phone, 'hola', keys, 'https://yavaya.lat', how, answer(500))).toBe('later');
    expect(await ring(phone, 'hola', keys, 'https://yavaya.lat', how, (async () => { throw new Error('no network'); }) as unknown as typeof fetch)).toBe('later');
  });
});
