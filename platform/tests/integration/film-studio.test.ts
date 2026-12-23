import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { eq } from 'drizzle-orm';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { resetServerEnvCache } from '@/config/env';
import { closeDb, db } from '@/server/db/client';
import { auditEvents, filmAssets, filmJobs, filmKeys, users } from '@/server/db/schema';
import { grantRole } from '@/server/domains/access/authorize';
import { isFounder } from '@/server/domains/film-studio/access';
import { addAsset, changeAsset, library, reuseFilm } from '@/server/domains/film-studio/library';
import { forgetKey, saveKey } from '@/server/domains/film-studio/key';
import { checkKey, confirm, connection, dropOldQuotes, films, quote, refresh, stop } from '@/server/domains/film-studio/service';
import { register } from '@/server/domains/identity/service';
import { useMediaStorageForTests } from '@/server/domains/media/storage';

import { resetTransactionalData } from '../helpers/database';
import { MemoryStorage } from '../helpers/memory-storage';

/**
 * Yavaya Studio (docs/FILM-STUDIO.md) against a stand-in for Higgsfield's API
 * that answers as their documentation says. No film is made and nothing is
 * paid here.
 */
const KEY = 'test-key-id:test-key-secret';
const HOST = 'https://api.higgsfield.ai/';
const ORIGINAL = Buffer.from('the original film, byte for byte');
const context = { networkHash: null, addressHash: 'film-studio', deviceFingerprint: null, userAgent: 'vitest' };

type Call = { method: string; url: string; headers: Headers; body: unknown };
class StandIn {
  calls: Call[] = [];
  usd = '0.40';
  state: Record<string, unknown> = { status: 'queued' };
  /** What the next submissions answer, before they go well. */
  submits: (Response | Error)[] = [];
  readonly known = new Map<string, string>();
  readonly fetch = (async (input: string | URL | Request, init: RequestInit = {}) => {
    const url = String(input);
    this.calls.push({ method: init.method ?? 'GET', url, headers: new Headers(init.headers), body: typeof init.body === 'string' ? JSON.parse(init.body) : init.body });
    if (url.startsWith(`${HOST}estimate/`)) return Response.json({ usd: this.usd });
    if (url === `${HOST}files/generate-upload-url`) return Response.json({ public_url: `https://cdn.test/in/${this.calls.length}`, upload_url: 'https://storage.test/put', upload_headers: { 'x-amz-tagging': 'retention=temporary' } });
    if (url === 'https://storage.test/put') return new Response(null, { status: 200 });
    if (url.startsWith(`${HOST}models/usage`)) return Response.json({ time_series: [{ results: [{ cost: '1.20' }, { cost: '0.30' }] }] });
    if (url.endsWith('/status')) return Response.json({ request_id: 'x', ...this.state });
    if (url.endsWith('/cancel')) return new Response(null, { status: 202 });
    if (url === 'https://cdn.test/out.mp4') return new Response(ORIGINAL, { headers: { 'content-length': String(ORIGINAL.length) } });
    const next = this.submits.shift();
    if (next instanceof Error) throw next;
    if (next) return next;
    const once = new Headers(init.headers).get('idempotency-key')!;
    if (!this.known.has(once)) this.known.set(once, crypto.randomUUID());
    return Response.json({ status: 'queued', request_id: this.known.get(once) }, { headers: { 'x-correlation-id': 'corr-1' } });
  }) as typeof fetch;
  to = (part: string) => this.calls.filter(({ url }) => url.includes(part));
  ordered = () => this.calls.filter(({ method, url }) => method === 'POST' && url.startsWith(`${HOST}meta/`));
}

let api: StandIn;
let storage: MemoryStorage;
let who: { userId: string; status: string };

async function person(admin: boolean) {
  const { userId } = await register(db(), { email: `film-${crypto.randomUUID()}@example.com`, password: 'a-sufficiently-long-passphrase', displayName: 'Prueba', locale: 'es', acceptedTerms: true }, context);
  const [row] = await db().update(users).set({ status: 'active' }).where(eq(users.id, userId)).returning({ email: users.email });
  if (admin) await grantRole(db(), { userId, roleKey: 'admin', grantedBy: null });
  return { who: { userId, status: 'active' }, email: row!.email };
}
const settings = (values: Record<string, string>) => {
  Object.entries(values).forEach(([key, value]) => vi.stubEnv(key, value));
  resetServerEnvCache();
};
const body = (bytes: Buffer) => new Response(new Uint8Array(bytes)).body!;
const picture = async (title: string, roxi = true) => addAsset(db(), who, { title, roxi, contentType: 'image/png', body: body(await sharp({ create: { width: 64, height: 96, channels: 3, background: '#223344' } }).png().toBuffer()) });
const clip = (seconds: number) => {
  const folder = mkdtempSync(path.join(tmpdir(), 'film-test-'));
  const file = path.join(folder, 'a.mp4');
  execFileSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', `color=c=navy:s=128x128:r=10:d=${seconds}`, '-pix_fmt', 'yuv420p', file]);
  const bytes = readFileSync(file);
  rmSync(folder, { recursive: true });
  return bytes;
};
const request = (over: Record<string, unknown> = {}) => ({ mode: 'text', prompts: ['Una linterna en Masaya'], copies: 1, seconds: 10, aspect: '9:16', source: null, references: [], ...over });
const order = async (over: Record<string, unknown> = {}) => {
  const price = await quote(db(), who, request(over), api.fetch);
  return confirm(db(), who, { batchId: price.batchId, totalUsd: price.totalUsd }, api.fetch);
};
const expectDomainError = (act: Promise<unknown>, code: string) => expect(act).rejects.toMatchObject({ code });
/** Long enough ago that the provider may be asked again. */
const later = () => db().update(filmJobs).set({ checkedAt: new Date(Date.now() - 3_600_000) });

beforeEach(async () => {
  await resetTransactionalData();
  await db().delete(filmJobs);
  api = new StandIn();
  storage = new MemoryStorage();
  useMediaStorageForTests(storage);
  const founder = await person(true);
  who = founder.who;
  settings({ HIGGSFIELD_API_KEY: KEY, PRIMARY_ADMIN_EMAIL: founder.email });
});
afterEach(() => {
  vi.unstubAllEnvs();
  resetServerEnvCache();
  useMediaStorageForTests(null);
});
afterAll(closeDb);

describe('who may open it', () => {
  it('only the founder: not another administrator, not a member with the address of the founder, and nobody while no account has it', async () => {
    const other = await person(true);
    const member = await person(false);
    expect(await isFounder(db(), who)).toBe(true);
    expect(await isFounder(db(), { ...who, status: 'suspended' })).toBe(false);
    expect(await isFounder(db(), other.who)).toBe(false);
    expect(await isFounder(db(), null)).toBe(false);
    settings({ PRIMARY_ADMIN_EMAIL: member.email });
    expect(await isFounder(db(), member.who)).toBe(false);
    settings({ PRIMARY_ADMIN_EMAIL: 'nobody@example.com' });
    expect(await isFounder(db(), who)).toBe(false);
  });

  it('answers everybody else that there is nothing there, before the provider is asked for anything', async () => {
    const other = (await person(true)).who;
    await expectDomainError(quote(db(), other, request(), api.fetch), 'not_found');
    await expectDomainError(confirm(db(), other, { batchId: crypto.randomUUID(), totalUsd: 0 }, api.fetch), 'not_found');
    await expectDomainError(connection(db(), other, api.fetch), 'not_found');
    expect(api.calls).toHaveLength(0);
  });
});

describe('the price comes first', () => {
  it('asks what it costs without making anything, and orders only after the yes', async () => {
    const price = await quote(db(), who, request({ copies: 3 }), api.fetch);
    expect(price).toMatchObject({ films: 3, eachUsd: 0.4, totalUsd: 1.2 });
    expect(api.ordered()).toHaveLength(0);
    expect(await films(db(), who.userId)).toHaveLength(0);
    await confirm(db(), who, { batchId: price.batchId, totalUsd: 1.2 }, api.fetch);
    expect(api.ordered()).toHaveLength(3);
    expect(new Set(api.ordered().map(({ headers }) => headers.get('idempotency-key'))).size).toBe(3);
    const [audited] = await db().select().from(auditEvents).where(eq(auditEvents.action, 'film_studio.films_ordered'));
    expect(audited?.metadata).toMatchObject({ films: 3, totalUsd: 1.2 });
  });

  it('sends nothing for another total, for a price that changed, for one that is old, or for a second press', async () => {
    const price = await quote(db(), who, request(), api.fetch);
    const yes = { batchId: price.batchId, totalUsd: price.totalUsd };
    await expectDomainError(confirm(db(), who, { ...yes, totalUsd: 0.1 }, api.fetch), 'conflict');
    api.usd = '0.80';
    await expectDomainError(confirm(db(), who, yes, api.fetch), 'conflict');
    api.usd = '0.40';
    expect(api.ordered()).toHaveLength(0);
    await confirm(db(), who, yes, api.fetch);
    await expectDomainError(confirm(db(), who, yes, api.fetch), 'not_found');
    expect(api.ordered()).toHaveLength(1);
    const old = await quote(db(), who, request(), api.fetch);
    await db().update(filmJobs).set({ createdAt: new Date(Date.now() - 2 * 86_400_000) }).where(eq(filmJobs.batchId, old.batchId));
    await expectDomainError(confirm(db(), who, { batchId: old.batchId, totalUsd: old.totalUsd }, api.fetch), 'conflict');
    expect(await dropOldQuotes(db())).toBe(1);
  });

  it('says why when the provider refuses, and orders nothing', async () => {
    const refusing = (status: number) => (async () => Response.json({ detail: 'no' }, { status })) as unknown as typeof fetch;
    expect(await connection(db(), who, refusing(401))).toMatchObject({ open: false, reason: 'film.error.key' });
    expect(await connection(db(), who, refusing(404))).toMatchObject({ open: false, reason: 'film.error.not_open' });
    await expect(quote(db(), who, request(), refusing(403))).rejects.toMatchObject({ messageKey: 'film.error.balance' });
    expect(await connection(db(), who, api.fetch)).toMatchObject({ open: true, perSecondUsd: 0.1, spentUsd: 1.5 });
    settings({ HIGGSFIELD_API_KEY: 'not a key' });
    expect(await connection(db(), who, api.fetch)).toMatchObject({ open: false, reason: 'film.error.no_key' });
  });
});

describe('the key that is given on the page', () => {
  const save = (key: string, as = who) => saveKey(db(), as, key, checkKey, api.fetch);
  const used = () => new Set(api.calls.filter(({ url }) => url.startsWith(HOST)).map(({ headers }) => headers.get('authorization')));

  it('is tried without paying, kept sealed, used from then on, and never told again', async () => {
    settings({ HIGGSFIELD_API_KEY: '' });
    expect(await connection(db(), who, api.fetch)).toMatchObject({ open: false, reason: 'film.error.no_key', key: { canSave: true, savedAt: null } });
    await save('  Key page-id:page-secret ');
    expect(api.ordered()).toHaveLength(0);
    const [row] = await db().select().from(filmKeys);
    expect(row!.keySealed).toMatch(/^v1\./);
    expect(row!.keySealed).not.toContain('page-secret');
    const state = await connection(db(), who, api.fetch);
    expect(state).toMatchObject({ open: true, key: { savedAt: row!.savedAt.toISOString() } });
    await order();
    expect(used()).toEqual(new Set(['Key page-id:page-secret']));
    const written = JSON.stringify([state, await db().select().from(auditEvents), await db().select().from(filmJobs)], (_, value: unknown) => (typeof value === 'bigint' ? String(value) : value));
    expect(written).toContain('film_studio.key_saved');
    expect(written).not.toContain('page-secret');
  });

  it('goes before the one of the environment, which is back once it is deleted', async () => {
    await save('page-id:page-secret');
    api.calls = [];
    await connection(db(), who, api.fetch);
    expect(used()).toEqual(new Set(['Key page-id:page-secret']));
    await forgetKey(db(), who);
    api.calls = [];
    await connection(db(), who, api.fetch);
    expect(used()).toEqual(new Set([`Key ${KEY}`]));
  });

  it('is not kept when it is no key, when the provider refuses it or does not answer, or for anybody else', async () => {
    await expectDomainError(save('hello'), 'validation_failed');
    const answers = (status: number) => (async () => (status ? Response.json({ detail: 'no' }, { status }) : Promise.reject(new Error('down')))) as unknown as typeof fetch;
    for (const status of [401, 500, 0]) await expectDomainError(saveKey(db(), who, 'page-id:page-secret', checkKey, answers(status)), 'validation_failed');
    const other = await person(true);
    await expectDomainError(save('page-id:page-secret', other.who), 'not_found');
    settings({ ROXI_KEY: '' });
    await expectDomainError(save('page-id:page-secret'), 'validation_failed');
    expect(await db().select().from(filmKeys)).toHaveLength(0);
    settings({ ROXI_KEY: 'k'.repeat(40) });
    // A good key of an account without balance yet is kept.
    await saveKey(db(), who, 'page-id:page-secret', checkKey, answers(403));
    expect(await db().select().from(filmKeys)).toHaveLength(1);
  });
});

describe('what is sent', () => {
  it('uses the real model at its four addresses, with every reference in its order', async () => {
    const [one, two, video] = [await picture('Roxi de frente'), await picture('Roxi de lado'), await addAsset(db(), who, { title: 'Paseo', roxi: false, contentType: 'video/mp4', body: body(clip(5)) })];
    await order();
    await order({ mode: 'image', references: [one.id] });
    await order({ mode: 'references', references: [two.id, video.id, one.id] });
    await order({ mode: 'edit', source: video.id, references: [one.id] });
    await order({ mode: 'extend', source: video.id, seconds: 30 });
    const sent = api.ordered();
    expect(sent.map(({ url }) => url.slice(HOST.length))).toEqual(['text-to-video', 'reference-to-video', 'reference-to-video', 'edit', 'extend'].map((one) => `meta/muse-video-2.0/${one}`));
    expect(sent[0]!.body).toEqual({ prompt: 'Una linterna en Masaya', duration: 10, resolution: '720p', aspect_ratio: '9:16' });
    expect(sent[2]!.body).toMatchObject({ image_urls: [expect.any(String), expect.any(String)], video_urls: [expect.any(String)] });
    expect(sent[3]!.body).toMatchObject({ video_url: expect.any(String), image_urls: [expect.any(String)] });
    expect(sent[4]!.body).toMatchObject({ duration: 30 });
    expect(sent[4]!.body).not.toHaveProperty('aspect_ratio');
  });

  it('keeps the key in one header, for one host', async () => {
    const one = await picture('Roxi');
    await order({ mode: 'image', references: [one.id] });
    for (const { url, headers, body: sent } of api.calls) {
      expect(url).not.toContain('secret');
      expect(typeof sent === 'string' ? sent : JSON.stringify(sent ?? '')).not.toContain('test-key-secret');
      expect(headers.get('authorization')).toBe(url.startsWith(HOST) ? `Key ${KEY}` : null);
    }
    expect(JSON.stringify(await db().select().from(filmJobs))).not.toContain('test-key-secret');
  });

  it('refuses here what the model does not take', async () => {
    const [image, video] = [await picture('Roxi'), await addAsset(db(), who, { title: 'Paseo', roxi: false, contentType: 'video/mp4', body: body(clip(16)) })];
    const second = await addAsset(db(), who, { title: 'Otro', roxi: false, contentType: 'video/mp4', body: body(clip(16)) });
    const reasons: [Record<string, unknown>, string][] = [
      [{ seconds: 3 }, 'film.error.seconds'], [{ seconds: 31 }, 'film.error.seconds'], [{ prompts: [' '] }, 'film.error.prompt'], [{ copies: 6, prompts: ['a', 'b'] }, 'film.error.batch'], [{ aspect: '2:1' }, 'film.error.request'],
      [{ references: [image.id] }, 'film.error.too_many'], [{ mode: 'image' }, 'film.error.needs_image'], [{ mode: 'references' }, 'film.error.needs_any'], [{ mode: 'edit' }, 'film.error.source'], [{ mode: 'edit', source: image.id }, 'film.error.source'],
      [{ mode: 'references', references: [video.id, second.id] }, 'film.error.videos_together'], [{ mode: 'references', references: [image.id, image.id] }, 'film.error.twice'],
    ];
    for (const [over, messageKey] of reasons) await expect(quote(db(), who, request(over), api.fetch)).rejects.toMatchObject({ messageKey });
    expect(api.calls).toHaveLength(0);
  });
});

describe('after the yes', () => {
  it('follows a film to the end and keeps the original, byte for byte', async () => {
    const [film] = await order();
    expect(film).toMatchObject({ state: 'queued', correlationId: 'corr-1' });
    await refresh(db(), api.fetch);
    expect(api.to('/status')).toHaveLength(0); // It was only just sent: too soon to ask.
    await later();
    api.state = { status: 'in_progress' };
    await refresh(db(), api.fetch);
    expect((await films(db(), who.userId))[0]?.state).toBe('in_progress');
    await later();
    api.state = { status: 'completed', video: { url: 'https://cdn.test/out.mp4' } };
    expect(await refresh(db(), api.fetch)).toEqual({ looked: 1, finished: 1 });
    const [made] = await films(db(), who.userId);
    expect(made).toMatchObject({ state: 'completed', byteSize: ORIGINAL.length });
    expect(storage.objects.get(made!.storageKey!)?.body.equals(ORIGINAL)).toBe(true);
    const [again, twice] = [await reuseFilm(db(), who, made!.id), await reuseFilm(db(), who, made!.id)];
    expect(again).toMatchObject({ kind: 'video', durationMs: 10_000, storageKey: made!.storageKey });
    expect(twice.id).toBe(again.id);
  });

  it('asks again with the same key when nobody answered, and never orders two', async () => {
    api.submits = [new Error('socket hang up')];
    const [film] = await order();
    expect(film?.state).toBe('submitting');
    await later();
    await refresh(db(), api.fetch);
    const sent = api.ordered();
    expect(sent).toHaveLength(2);
    expect(sent[0]!.headers.get('idempotency-key')).toBe(sent[1]!.headers.get('idempotency-key'));
    expect(sent[0]!.body).toEqual(sent[1]!.body);
    expect(api.known.size).toBe(1);
    expect((await films(db(), who.userId))[0]?.state).toBe('queued');
  });

  it('tries again to keep a film whose copy was cut short', async () => {
    await order();
    await later();
    api.state = { status: 'completed', video: { url: 'https://cdn.test/gone.mp4' } };
    api.submits = [new Error('reset')];
    await refresh(db(), api.fetch);
    expect((await films(db(), who.userId))[0]).toMatchObject({ state: 'saving', failure: 'film.error.not_saved' });
    await db().update(filmJobs).set({ resultUrl: 'https://cdn.test/out.mp4' });
    await later();
    await refresh(db(), api.fetch);
    expect((await films(db(), who.userId))[0]).toMatchObject({ state: 'completed', failure: null });
    expect(storage.openUploads).toBe(0);
  });

  it('says what failed, and stops only what has not begun', async () => {
    api.submits = [Response.json({ detail: 'Insufficient balance' }, { status: 403 })];
    expect((await order())[0]).toMatchObject({ state: 'failed', failure: 'film.error.balance' });
    const [film] = await order();
    await stop(db(), who, film!.id, api.fetch);
    await expectDomainError(stop(db(), who, film!.id, api.fetch), 'conflict');
    const [, refused] = [await later(), (await order())[0]!];
    await later();
    api.state = { status: 'nsfw' };
    await refresh(db(), api.fetch);
    expect((await films(db(), who.userId)).find(({ id }) => id === refused.id)?.state).toBe('nsfw');
  });
});

describe('the library', () => {
  it("puts Roxi first, keeps a removed file, and takes only what is what it says it is", async () => {
    const rest = await picture('Mercado', false);
    const roxi = await picture('Roxi');
    await changeAsset(db(), who, rest.id, { roxi: true });
    expect((await library(db(), who.userId)).every((asset) => asset.roxi)).toBe(true);
    await changeAsset(db(), who, roxi.id, { removed: true });
    expect((await library(db(), who.userId)).map(({ id }) => id)).toEqual([rest.id]);
    expect(storage.objects.has(roxi.storageKey)).toBe(true);
    const add = (contentType: string, bytes: Buffer) => addAsset(db(), who, { title: '', roxi: false, contentType, body: body(bytes) });
    await expect(add('image/png', Buffer.from('not a picture'))).rejects.toMatchObject({ messageKey: 'film.error.type' });
    await expect(add('text/html', Buffer.from('<p>'))).rejects.toMatchObject({ messageKey: 'film.error.type' });
    await expect(add('video/mp4', clip(2))).rejects.toMatchObject({ messageKey: 'film.error.video_length' });
    expect(await db().select().from(filmAssets)).toHaveLength(2);
  });
});
