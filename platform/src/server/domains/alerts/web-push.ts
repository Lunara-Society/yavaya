import 'server-only';
import { createCipheriv, createECDH, createHash, createPrivateKey, hkdfSync, randomBytes, sign } from 'node:crypto';

/**
 * Ringing a phone through its own browser (Web Push), without any company in between that charges or reads it.
 *
 * What is said travels sealed to that one browser (RFC 8291, https://www.rfc-editor.org/rfc/rfc8291): the message service
 * of Google, Mozilla or Apple carries it and cannot open it. Each call is signed with our own keys (VAPID, RFC 8292), so that
 * nobody else can ring the phones of our members. The example of RFC 8291 is a test (tests/unit/web-push.test.ts).
 */
export type Phone = { endpoint: string; p256dh: string; auth: string };
export type Keys = { publicKey: string; privateKey: string };

const CURVE = 'prime256v1';
const [POINT, SECRET, SALT, TAG] = [65, 16, 16, 16];
const RECORD = 4096;
/** What fits in one record: RFC 8291, section 4. */
export const LONGEST_PUSH = 3993;
const HOUR_S = 3600;
/** A signature lasts at most a day (RFC 8292, section 2). */
const SIGNED_FOR_S = 12 * HOUR_S;

const from64 = (text: string) => Buffer.from(text, 'base64url');

/**
 * The message services of the browsers. The address comes from the member's browser, and this server calls it: anything
 * else would let somebody point it wherever they want.
 */
const SERVICES = ['googleapis.com', 'google.com', 'push.services.mozilla.com', 'push.apple.com', 'notify.windows.com'];
export function isPhone(value: unknown): value is Phone {
  if (!value || typeof value !== 'object') return false;
  const { endpoint, p256dh, auth } = value as Record<string, unknown>;
  if (typeof endpoint !== 'string' || typeof p256dh !== 'string' || typeof auth !== 'string' || endpoint.length > 1000) return false;
  let url: URL;
  try { url = new URL(endpoint); } catch { return false; }
  const host = url.hostname;
  return url.protocol === 'https:' && !url.port && !url.username && SERVICES.some((service) => host === service || host.endsWith(`.${service}`)) && from64(p256dh).length === POINT && from64(p256dh)[0] === 4 && from64(auth).length === SECRET;
}

export function newKeys(): Keys {
  const pair = createECDH(CURVE);
  pair.generateKeys();
  // One key in 256 begins with a zero, which Node leaves out.
  const mine = pair.getPrivateKey();
  return { publicKey: pair.getPublicKey('base64url', 'uncompressed'), privateKey: Buffer.concat([Buffer.alloc(32 - mine.length), mine]).toString('base64url') };
}

/** The body of the call: salt, record size, our key of this one message, and the sealed text. */
export function sealFor(phone: Pick<Phone, 'p256dh' | 'auth'>, text: string, fixed?: { salt: Buffer; keys: Keys }): Buffer {
  const plain = Buffer.from(text, 'utf8');
  if (plain.length > LONGEST_PUSH) throw new Error('push too long');
  const theirs = from64(phone.p256dh);
  const pair = createECDH(CURVE);
  if (fixed) pair.setPrivateKey(from64(fixed.keys.privateKey)); else pair.generateKeys();
  const ours = pair.getPublicKey(null, 'uncompressed');
  const salt = fixed?.salt ?? randomBytes(SALT);
  const derive = (secret: Buffer | ArrayBuffer, with_: Buffer, about: Buffer, size: number) => Buffer.from(hkdfSync('sha256', Buffer.from(secret as ArrayBuffer), with_, about, size));
  const shared = derive(pair.computeSecret(theirs), from64(phone.auth), Buffer.concat([Buffer.from('WebPush: info\0'), theirs, ours]), 32);
  const key = derive(shared, salt, Buffer.from('Content-Encoding: aes128gcm\0'), 16);
  const nonce = derive(shared, salt, Buffer.from('Content-Encoding: nonce\0'), 12);
  const cipher = createCipheriv('aes-128-gcm', key, nonce, { authTagLength: TAG });
  // 2 closes the last record.
  const sealed = Buffer.concat([cipher.update(Buffer.concat([plain, Buffer.from([2])])), cipher.final(), cipher.getAuthTag()]);
  const size = Buffer.alloc(4);
  size.writeUInt32BE(RECORD);
  return Buffer.concat([salt, size, Buffer.from([ours.length]), ours, sealed]);
}

/** Who calls, signed: for that service and for half a day. */
export function signedBy(keys: Keys, endpoint: string, contact: string, now = Date.now()): string {
  const point = from64(keys.publicKey);
  const key = createPrivateKey({ format: 'jwk', key: { kty: 'EC', crv: 'P-256', d: keys.privateKey, x: point.subarray(1, 33).toString('base64url'), y: point.subarray(33).toString('base64url') } });
  const part = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const said = `${part({ typ: 'JWT', alg: 'ES256' })}.${part({ aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + SIGNED_FOR_S, sub: contact })}`;
  return `vapid t=${said}.${sign('sha256', Buffer.from(said), { key, dsaEncoding: 'ieee-p1363' }).toString('base64url')}, k=${keys.publicKey}`;
}

export const markOf = (endpoint: string): string => createHash('sha256').update(endpoint).digest('hex');

export type Rang = 'rang' | 'gone' | 'later';
/** `keepFor`: how long the service tries when the phone is off, in seconds. `now`: wakes a phone that is saving battery. */
export type How = { keepFor: number; now: boolean };
const WAIT_MS = 10_000;

export async function ring(phone: Phone, text: string, keys: Keys, contact: string, how: How, call: typeof fetch = fetch): Promise<Rang> {
  try {
    const answer = await call(phone.endpoint, {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(WAIT_MS),
      headers: { authorization: signedBy(keys, phone.endpoint, contact), 'content-encoding': 'aes128gcm', 'content-type': 'application/octet-stream', ttl: String(how.keepFor), urgency: how.now ? 'high' : 'normal' },
      body: new Uint8Array(sealFor(phone, text)),
    });
    if (answer.ok) return 'rang';
    // The browser was removed, or they took the permission back.
    return answer.status === 404 || answer.status === 410 ? 'gone' : 'later';
  } catch { return 'later'; }
}
