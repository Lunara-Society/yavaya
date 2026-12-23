import 'server-only';
import { randomUUID } from 'node:crypto';
import { createWriteStream } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { and, desc, eq, inArray, isNull } from 'drizzle-orm';
import { FILM_STUDIO_RULES } from '@/config/business-rules';
import { ASSET_TYPES, MUSE, type AssetKind } from '@/config/film-studio';
import type { Database, Executor } from '@/server/db/client';
import { filmAssets, filmJobs } from '@/server/db/schema';
import { errors } from '@/server/errors';
import type { AuthContext } from '@/server/domains/access/authorize';
import { recordAudit } from '@/server/domains/audit/service';
import { sniffImageType } from '@/server/domains/media/image';
import { mediaStorage, type MediaStorage } from '@/server/domains/media/storage';
import { probe } from '@/server/domains/mirador/process';
import { requireFounder } from './access';

/**
 * What the studio keeps: Roxi's pictures and every other reference, and the
 * films. Files are kept byte for byte as they came: nothing here is encoded
 * again, so nothing loses quality.
 */
export type Asset = typeof filmAssets.$inferSelect;
const TITLE_MAX = 80;

export function store(): MediaStorage {
  const storage = mediaStorage();
  if (!storage?.multipart || !storage.stream) throw errors.integrationUnconfigured('media_storage');
  return storage;
}

/** Copies a stream into the bucket in parts, so that a long film never has to fit in memory. Returns how large it was. */
export async function keepStream(storage: MediaStorage, key: string, contentType: string, body: AsyncIterable<Uint8Array>): Promise<number> {
  const writer = storage.multipart!;
  const upload = await writer.start(key, contentType);
  const parts: { partNumber: number; etag: string }[] = [];
  let waiting: Uint8Array[] = [];
  let held = 0;
  let size = 0;
  const flush = async () => {
    const partNumber = parts.length + 1;
    parts.push({ partNumber, etag: await writer.part(key, upload, partNumber, Buffer.concat(waiting)) });
    waiting = [];
    held = 0;
  };
  try {
    for await (const chunk of body) {
      waiting.push(chunk);
      held += chunk.length;
      size += chunk.length;
      if (held >= FILM_STUDIO_RULES.partBytes) await flush();
    }
    if (!size) throw new Error('empty file');
    if (held) await flush();
    await writer.complete(key, upload, parts);
    return size;
  } catch (error) {
    await writer.abort(key, upload).catch(() => undefined);
    throw error;
  }
}

async function* upTo(body: AsyncIterable<Uint8Array>, most: number): AsyncIterable<Uint8Array> {
  let size = 0;
  for await (const chunk of body) {
    size += chunk.length;
    if (size > most) throw errors.validation('film.error.too_big');
    yield chunk;
  }
}

/** What a file really is, whatever it was called. */
async function measured(file: string, contentType: string, kind: AssetKind): Promise<{ durationMs: number | null; width: number | null; height: number | null }> {
  if (kind === 'image') {
    const { open } = await import('node:fs/promises');
    const handle = await open(file);
    try {
      const head = Buffer.alloc(64);
      await handle.read(head, 0, head.length, 0);
      if (sniffImageType(head) !== contentType) throw errors.validation('film.error.type');
    } finally {
      await handle.close();
    }
    const { default: sharp } = await import('sharp');
    const found = await sharp(file).metadata().catch(() => null);
    if (!found?.width || !found.height) throw errors.validation('film.error.type');
    return { durationMs: null, width: found.width, height: found.height };
  }
  const found = await probe(file).catch(() => null);
  const right = kind === 'video' ? found?.formats.includes('mp4') && found.width > 0 : found?.formats.includes('wav');
  if (!found || !right || !found.durationMs) throw errors.validation('film.error.type');
  if (kind === 'video' && (found.durationMs < MUSE.inputVideo.leastSeconds * 1000 || found.durationMs > MUSE.inputVideo.mostSecondsTogether * 1000)) throw errors.validation('film.error.video_length');
  return { durationMs: found.durationMs, width: found.width || null, height: found.height || null };
}

export async function addAsset(database: Database, who: AuthContext | null, input: { title: string; roxi: boolean; contentType: string; body: ReadableStream<Uint8Array> }): Promise<Asset> {
  const founder = await requireFounder(database, who);
  const type = ASSET_TYPES[input.contentType];
  if (!type) throw errors.validation('film.error.type');
  const storage = store();
  const title = input.title.trim().slice(0, TITLE_MAX) || type.kind;
  const folder = await mkdtemp(path.join(tmpdir(), 'film-'));
  const file = path.join(folder, `asset.${type.extension}`);
  try {
    await pipeline(upTo(Readable.fromWeb(input.body as never), FILM_STUDIO_RULES.assetMaxBytes), createWriteStream(file));
    const facts = await measured(file, input.contentType, type.kind);
    const id = randomUUID();
    const storageKey = `film-studio/assets/${id}.${type.extension}`;
    const { createReadStream } = await import('node:fs');
    const byteSize = await keepStream(storage, storageKey, input.contentType, createReadStream(file));
    return await database.transaction(async (tx) => {
      const [asset] = await tx.insert(filmAssets).values({ id, ownerUserId: founder.userId, kind: type.kind, title, roxi: input.roxi, storageKey, contentType: input.contentType, byteSize, ...facts }).returning();
      await recordAudit(tx, { actorType: 'admin', actorUserId: founder.userId, action: 'film_studio.asset_added', subjectType: 'film_asset', subjectId: id, metadata: { kind: type.kind, roxi: input.roxi, byteSize } });
      return asset!;
    });
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}

/** A finished film becomes something to edit, to continue or to refer to. The file is the same one: nothing is copied. */
export async function reuseFilm(database: Database, who: AuthContext | null, jobId: string): Promise<Asset> {
  const founder = await requireFounder(database, who);
  const [job] = await database.select().from(filmJobs).where(and(eq(filmJobs.id, jobId), eq(filmJobs.ownerUserId, founder.userId), eq(filmJobs.state, 'completed'))).limit(1);
  if (!job?.storageKey) throw errors.notFound('film');
  const [there] = await database.select().from(filmAssets).where(and(eq(filmAssets.ownerUserId, founder.userId), eq(filmAssets.storageKey, job.storageKey), isNull(filmAssets.removedAt))).limit(1);
  if (there) return there;
  const [asset] = await database
    .insert(filmAssets)
    .values({ ownerUserId: founder.userId, kind: 'video', title: job.prompt.slice(0, TITLE_MAX), storageKey: job.storageKey, contentType: 'video/mp4', byteSize: job.byteSize ?? 0, durationMs: job.seconds * 1000 })
    .returning();
  return asset!;
}

export async function changeAsset(database: Database, who: AuthContext | null, id: string, change: { roxi?: boolean; removed?: true }): Promise<void> {
  const founder = await requireFounder(database, who);
  const changed = await database
    .update(filmAssets)
    .set({ ...(change.roxi === undefined ? {} : { roxi: change.roxi }), ...(change.removed ? { removedAt: new Date() } : {}) })
    .where(and(eq(filmAssets.id, id), eq(filmAssets.ownerUserId, founder.userId), isNull(filmAssets.removedAt)))
    .returning({ id: filmAssets.id });
  if (!changed.length) throw errors.notFound('film_asset');
}

/** Roxi's first, and then the newest. */
export async function library(executor: Executor, userId: string): Promise<Asset[]> {
  return executor.select().from(filmAssets).where(and(eq(filmAssets.ownerUserId, userId), isNull(filmAssets.removedAt))).orderBy(desc(filmAssets.roxi), desc(filmAssets.createdAt));
}

/** These, in this order. One that is missing stops everything: a film is never made without a reference that was chosen. */
export async function chosen(executor: Executor, userId: string, ids: string[]): Promise<Asset[]> {
  if (!ids.length) return [];
  const found = await executor.select().from(filmAssets).where(and(eq(filmAssets.ownerUserId, userId), inArray(filmAssets.id, ids), isNull(filmAssets.removedAt)));
  const byId = new Map(found.map((asset) => [asset.id, asset]));
  return ids.map((id) => {
    const asset = byId.get(id);
    if (!asset) throw errors.notFound('film_asset');
    return asset;
  });
}
