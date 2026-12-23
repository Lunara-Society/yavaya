import 'server-only';
import { randomUUID } from 'node:crypto';
import { and, asc, desc, eq, inArray, isNull, lt, ne, or, sql } from 'drizzle-orm';
import { z } from 'zod';
import { FILM_STUDIO_RULES } from '@/config/business-rules';
import { MUSE, MUSE_ASPECTS, MUSE_MODES, MUSE_MODE_KEYS, type AssetKind, type MuseMode } from '@/config/film-studio';
import type { Database, Executor } from '@/server/db/client';
import { filmJobs } from '@/server/db/schema';
import { errors, isDomainError } from '@/server/errors';
import type { AuthContext } from '@/server/domains/access/authorize';
import { recordAudit } from '@/server/domains/audit/service';
import { mediaStorage } from '@/server/domains/media/storage';
import { requireFounder } from './access';
import { giveBack } from './credits';
import { cancel, estimate, HiggsfieldError, lend, spent, statusOf, submit, type Fetcher, type Line } from './higgsfield';
import { keyState, lineTo } from './key';
import { chosen, keepStream, store, type Asset } from './library';

/**
 * Films made with Muse Video 2 (docs/FILM-STUDIO.md).
 *
 * Money goes out in one place only, `confirm`, and only for a price that the
 * provider gave for exactly this film and that the founder said yes to. Just
 * before, the price is asked for again: that one call also proves that the
 * key is good, that the model is open to this account and that it still
 * costs the same. If anything of that changed, nothing is sent.
 */
export type Film = typeof filmJobs.$inferSelect;
const WAITING = ['queued', 'in_progress'];
export const MOVING = ['submitting', ...WAITING, 'saving'];
const DOWNLOAD_WITHIN_MS = 10 * 60_000;
/** Prices are compared in hundredths of a cent, for 0.1 + 0.2 is not 0.3. */
const cents = (usd: number) => Math.round(usd * 10_000);

export const filmRequest = z
  .object({
    mode: z.enum(MUSE_MODE_KEYS as [MuseMode, ...MuseMode[]]),
    prompts: z.array(z.string().trim().min(1, 'film.error.prompt').max(MUSE.promptMax, 'film.error.prompt')).min(1, 'film.error.prompt').max(FILM_STUDIO_RULES.batchMax, 'film.error.batch'),
    copies: z.number().int().min(1).max(FILM_STUDIO_RULES.batchMax),
    seconds: z.number().int().min(MUSE.seconds.least, 'film.error.seconds').max(MUSE.seconds.most, 'film.error.seconds'),
    aspect: z.enum(MUSE_ASPECTS),
    source: z.string().uuid().nullable(),
    references: z.array(z.string().uuid()).max(30),
  })
  .refine((one) => one.prompts.length * one.copies <= FILM_STUDIO_RULES.batchMax, 'film.error.batch')
  .refine((one) => new Set([...one.references, one.source]).size === one.references.length + 1, 'film.error.twice');
export type FilmRequest = z.infer<typeof filmRequest>;

/** What the provider would refuse is refused here, with a reason that can be read. */
export function checkInputs(mode: MuseMode, source: Asset | null, references: Asset[]): void {
  const { takes, needs, source: wantsSource } = MUSE_MODES[mode];
  if (wantsSource ? source?.kind !== 'video' : source) throw errors.validation('film.error.source');
  const many = (kind: AssetKind) => references.filter((one) => one.kind === kind).length;
  const over = (['image', 'video', 'audio'] as const).find((kind) => many(kind) > takes[kind]);
  if (over) throw errors.validation('film.error.too_many', { kind: over, most: takes[over] });
  if (needs && !(needs === 'any' ? references.length : many(needs))) throw errors.validation(`film.error.needs_${needs}`);
  const videos = [source, ...references].filter((one): one is Asset => one?.kind === 'video');
  if (videos.some((one) => (one.durationMs ?? 0) < MUSE.inputVideo.leastSeconds * 1000)) throw errors.validation('film.error.video_length');
  if (videos.reduce((sum, one) => sum + (one.durationMs ?? 0), 0) > MUSE.inputVideo.mostSecondsTogether * 1000) throw errors.validation('film.error.videos_together');
}

type Lent = { asset: Pick<Asset, 'kind'>; url: string };

/** The provider's own words for a film. Lists that are empty are left out, as they ask. */
export function payloadFor(request: Pick<FilmRequest, 'mode' | 'seconds' | 'aspect'>, prompt: string, source: string | null, references: Lent[]): Record<string, unknown> {
  const of = (kind: AssetKind) => references.filter(({ asset }) => asset.kind === kind).map(({ url }) => url);
  const lists = Object.fromEntries((['image', 'video', 'audio'] as const).map((kind) => [`${kind}_urls`, of(kind)] as const).filter(([, urls]) => urls.length));
  return { prompt, ...(source ? { video_url: source } : {}), ...lists, duration: request.seconds, resolution: MUSE.resolution, ...(MUSE_MODES[request.mode].ownShape ? {} : { aspect_ratio: request.aspect }) };
}

const REASONS: Readonly<Record<number, string>> = { 0: 'film.error.no_answer', 401: 'film.error.key', 403: 'film.error.balance', 404: 'film.error.not_open', 423: 'film.error.not_open', 429: 'film.error.busy', 451: 'film.error.not_open', 503: 'film.error.not_open' };
const reasonFor = (error: HiggsfieldError) => REASONS[error.status] ?? (error.status >= 500 ? 'film.error.no_answer' : 'film.error.refused');
/** What went wrong at the provider, as the founder can read it. */
export function told(error: unknown): never {
  if (error instanceof HiggsfieldError) throw errors.validation(reasonFor(error), { status: error.status, detail: error.detail, correlationId: error.correlationId });
  throw error;
}

export type Quote = { batchId: string; films: number; eachUsd: number; totalUsd: number; until: string };

/** The way to the provider, or a plain answer that it is not set up. */
export async function ready(database: Database, fetcher: Fetcher): Promise<Line> {
  const line = await lineTo(database, fetcher);
  if (!line) throw errors.validation('film.error.no_key');
  return line;
}

/** What it would cost. Nothing is made; the references are lent to the provider, which deletes them on its own. */
export async function quote(database: Database, who: AuthContext | null, raw: unknown, fetcher: Fetcher = fetch): Promise<Quote> {
  const founder = await requireFounder(database, who);
  const parsed = filmRequest.safeParse(raw);
  if (!parsed.success) throw errors.validation(parsed.error.issues[0]?.message.startsWith('film.') ? parsed.error.issues[0].message : 'film.error.request');
  const request = parsed.data;
  const line = await ready(database, fetcher);
  const storage = store();
  const [source = null] = await chosen(database, founder.userId, request.source ? [request.source] : []);
  const references = await chosen(database, founder.userId, request.references);
  checkInputs(request.mode, source, references);
  const { path } = MUSE_MODES[request.mode];
  const hand = async (asset: Asset): Promise<Lent> => {
    const body = await storage.get(asset.storageKey);
    if (!body) throw errors.notFound('film_asset');
    return { asset, url: await lend(body, asset.contentType, line) };
  };
  try {
    const lent: Lent[] = [];
    // One after another: thirty large files at once would not fit in memory.
    for (const asset of references) lent.push(await hand(asset));
    const main = source ? (await hand(source)).url : null;
    const payloads = request.prompts.flatMap((prompt) => Array.from({ length: request.copies }, () => ({ prompt, payload: payloadFor(request, prompt, main, lent) })));
    const eachUsd = await estimate(path, payloads[0]!.payload, line);
    const batchId = randomUUID();
    const inputs = [...(source ? [{ ...named(source), source: true }] : []), ...references.map(named)];
    await database.insert(filmJobs).values(
      payloads.map(({ prompt, payload }, batchIndex) => ({ ownerUserId: founder.userId, engine: 'muse-video-2', mode: request.mode, prompt, seconds: request.seconds, aspect: MUSE_MODES[request.mode].ownShape ? 'source' : request.aspect, inputs, payload, batchId, batchIndex, priceUsd: eachUsd.toFixed(4) })),
    );
    return { batchId, films: payloads.length, eachUsd, totalUsd: cents(eachUsd * payloads.length) / 10_000, until: new Date(Date.now() + FILM_STUDIO_RULES.quoteMinutes * 60_000).toISOString() };
  } catch (error) {
    return told(error);
  }
}
const named = (asset: Asset) => ({ id: asset.id, kind: asset.kind, title: asset.title });

/** The founder said yes to `totalUsd` for this batch. The only place where money is spent. */
export async function confirm(database: Database, who: AuthContext | null, input: { batchId: string; totalUsd: number }, fetcher: Fetcher = fetch): Promise<Film[]> {
  const founder = await requireFounder(database, who);
  const mine = and(eq(filmJobs.batchId, input.batchId), eq(filmJobs.ownerUserId, founder.userId), eq(filmJobs.state, 'quoted'));
  const batch = await database.select().from(filmJobs).where(mine).orderBy(asc(filmJobs.batchIndex));
  const [first] = batch;
  if (!first) throw errors.notFound('film_quote');
  if (first.createdAt.getTime() < Date.now() - FILM_STUDIO_RULES.quoteMinutes * 60_000) throw errors.conflict('film.error.quote_old');
  if (cents(input.totalUsd) !== cents(Number(first.priceUsd) * batch.length)) throw errors.conflict('film.error.price_changed');
  const line = await ready(database, fetcher);
  const now = await estimate(MUSE_MODES[first.mode as MuseMode].path, first.payload, line).catch(told);
  if (cents(now) !== cents(Number(first.priceUsd))) throw errors.conflict('film.error.price_changed');
  // Claimed in one step: a second press finds nothing left to send.
  const claimed = await database.transaction(async (tx) => {
    const rows = await tx.update(filmJobs).set({ state: 'submitting', submittedAt: new Date(), checkedAt: new Date() }).where(mine).returning();
    if (!rows.length) throw errors.notFound('film_quote');
    await recordAudit(tx, { actorType: 'admin', actorUserId: founder.userId, action: 'film_studio.films_ordered', subjectType: 'film_batch', subjectId: input.batchId, metadata: { engine: first.engine, mode: first.mode, films: rows.length, seconds: first.seconds, totalUsd: input.totalUsd } });
    return rows;
  });
  await Promise.all(claimed.map((film) => send(database, film, line)));
  return films(database, founder.userId, { batchId: input.batchId });
}

const change = (database: Database, id: string, values: Partial<typeof filmJobs.$inferInsert>) => database.update(filmJobs).set(values).where(eq(filmJobs.id, id));

/** Sends one film that was paid for with a yes. Unanswered, it is sent again later with the same key, which can never make two. */
export async function send(database: Database, film: Film, line: Line): Promise<void> {
  try {
    const { requestId, correlationId } = await submit(MUSE_MODES[film.mode as MuseMode].path, film.payload, film.id, line);
    await change(database, film.id, { state: 'queued', requestId, correlationId, attempts: 0, checkedAt: new Date() });
  } catch (error) {
    if (!(error instanceof HiggsfieldError)) throw error;
    const attempts = film.attempts + 1;
    if (error.unclear && attempts < FILM_STUDIO_RULES.saveAttempts) await change(database, film.id, { attempts, correlationId: error.correlationId, checkedAt: new Date() });
    else await change(database, film.id, { state: 'failed', failure: error.unclear ? 'film.error.unclear' : reasonFor(error), correlationId: error.correlationId, attempts, finishedAt: new Date() });
  }
}

/** Takes one film to look at, if nobody else is looking at it. */
async function take(database: Database, film: Film, olderThanMs: number, values: Partial<typeof filmJobs.$inferInsert> = {}): Promise<boolean> {
  const rows = await database
    .update(filmJobs)
    .set({ checkedAt: new Date(), ...values })
    .where(and(eq(filmJobs.id, film.id), eq(filmJobs.state, film.state), or(isNull(filmJobs.checkedAt), lt(filmJobs.checkedAt, new Date(Date.now() - olderThanMs)))))
    .returning({ id: filmJobs.id });
  return rows.length > 0;
}

/** Brings the original here, byte for byte. */
async function keep(database: Database, film: Film, fetcher: Fetcher): Promise<void> {
  const attempts = film.attempts + 1;
  try {
    const storage = store();
    const response = await fetcher(film.resultUrl!, { signal: AbortSignal.timeout(DOWNLOAD_WITHIN_MS) });
    if (!response.ok || !response.body) throw new Error(`download ${response.status}`);
    const storageKey = `film-studio/films/${film.id}.mp4`;
    const byteSize = await keepStream(storage, storageKey, 'video/mp4', response.body as unknown as AsyncIterable<Uint8Array>);
    const expected = Number(response.headers.get('content-length') ?? byteSize);
    if (!response.headers.get('content-encoding') && expected !== byteSize) throw new Error('cut short');
    await change(database, film.id, { state: 'completed', storageKey, byteSize, attempts, failure: null, finishedAt: new Date() });
  } catch (error) {
    // The address of the file is as good as the file: only what went wrong is written down.
    console.error('film.keep', film.id, error instanceof Error ? error.name : 'failed');
    await change(database, film.id, { attempts, failure: 'film.error.not_saved', ...(attempts >= FILM_STUDIO_RULES.saveAttempts ? { state: 'failed', finishedAt: new Date() } : {}) });
  }
}

async function look(database: Database, film: Film, line: Line): Promise<void> {
  const often = FILM_STUDIO_RULES.checkSeconds * 1000;
  const slow = FILM_STUDIO_RULES.staleMinutes * 60_000;
  if (film.state === 'submitting') {
    if (await take(database, film, film.attempts ? often : slow)) await send(database, film, line);
    return;
  }
  if (film.state === 'saving') {
    // One that failed is tried again soon; one that only takes long is left alone.
    if (await take(database, film, film.failure ? often : slow, { failure: null })) await keep(database, film, line.fetcher);
    return;
  }
  if (!film.requestId || !(await take(database, film, often))) return;
  try {
    const found = await statusOf(film.requestId, line);
    if (found.state === 'completed') {
      if (!found.videoUrl) throw new HiggsfieldError(502, 'no video');
      const saving = { state: 'saving', resultUrl: found.videoUrl, attempts: 0, checkedAt: new Date() };
      const [row] = await database.update(filmJobs).set(saving).where(and(eq(filmJobs.id, film.id), eq(filmJobs.state, film.state))).returning();
      if (row) await keep(database, row, line.fetcher);
    } else if (WAITING.includes(found.state)) await change(database, film.id, { state: found.state });
    else await change(database, film.id, { state: found.state, failure: found.error, finishedAt: new Date() });
  } catch (error) {
    if (!(error instanceof HiggsfieldError)) throw error;
    // Not to be reached for a while says nothing about the film: it is asked about again. That it does not exist, does.
    if (error.status === 404) await change(database, film.id, { state: 'failed', failure: 'film.error.lost', correlationId: error.correlationId, finishedAt: new Date() });
  }
}

/** Asks about everything that is still being made. The page calls it while it is open, and the tick when it is not. */
export async function refresh(database: Database, fetcher: Fetcher = fetch): Promise<{ looked: number; finished: number }> {
  const moving = await database.select().from(filmJobs).where(inArray(filmJobs.state, MOVING)).orderBy(asc(filmJobs.createdAt));
  // Nothing to follow: no secret is asked for, and the tick runs where there is none. What a film that failed cost is given back either way.
  if (!moving.length) await giveBack(database);
  if (!moving.length) return { looked: 0, finished: 0 };
  const line = mediaStorage() ? await lineTo(database, fetcher) : null;
  if (!line) return { looked: 0, finished: 0 };
  for (const film of moving) await look(database, film, line);
  await giveBack(database);
  const [left] = await database.select({ n: sql<number>`count(*)::int` }).from(filmJobs).where(and(inArray(filmJobs.id, moving.map((film) => film.id)), inArray(filmJobs.state, MOVING)));
  return { looked: moving.length, finished: moving.length - (left?.n ?? 0) };
}

/** A price nobody said yes to is not history. */
export async function dropOldQuotes(database: Database): Promise<number> {
  const rows = await database.delete(filmJobs).where(and(eq(filmJobs.state, 'quoted'), lt(filmJobs.createdAt, new Date(Date.now() - 86_400_000)))).returning({ id: filmJobs.id });
  return rows.length;
}

export async function stop(database: Database, who: AuthContext | null, id: string, fetcher: Fetcher = fetch): Promise<void> {
  const founder = await requireFounder(database, who);
  const [film] = await database.select().from(filmJobs).where(and(eq(filmJobs.id, id), eq(filmJobs.ownerUserId, founder.userId))).limit(1);
  if (!film) throw errors.notFound('film');
  if (film.state !== 'queued' || !film.requestId) throw errors.conflict('film.error.begun');
  await cancel(film.requestId, await ready(database, fetcher)).catch((error: unknown) => {
    if (error instanceof HiggsfieldError && error.status === 400) throw errors.conflict('film.error.begun');
    return told(error);
  });
  await database.transaction(async (tx) => {
    await tx.update(filmJobs).set({ state: 'canceled', finishedAt: new Date() }).where(and(eq(filmJobs.id, id), eq(filmJobs.state, 'queued')));
    await recordAudit(tx, { actorType: 'admin', actorUserId: founder.userId, action: 'film_studio.film_canceled', subjectType: 'film', subjectId: id });
  });
}

/** Every film that was ever asked for, the newest first. Prices nobody accepted are not among them. */
export async function films(executor: Executor, userId: string, only: { batchId?: string; before?: Date } = {}): Promise<Film[]> {
  return executor
    .select()
    .from(filmJobs)
    .where(and(eq(filmJobs.ownerUserId, userId), ne(filmJobs.state, 'quoted'), only.batchId ? eq(filmJobs.batchId, only.batchId) : undefined, only.before ? lt(filmJobs.createdAt, only.before) : undefined))
    .orderBy(desc(filmJobs.createdAt), asc(filmJobs.batchIndex))
    .limit(FILM_STUDIO_RULES.historyPageSize);
}

type Link = { open: true; perSecondUsd: number; spentUsd: number | null } | { open: false; reason: string; detail: string | null };
export type Connection = Link & { key: Awaited<ReturnType<typeof keyState>> };
const SPENT_DAYS = 30;

/** Asks for the price of the shortest film. It makes nothing and costs nothing, and only a good key gets an answer. */
const lamp = (line: Line) => estimate(MUSE_MODES.text.path, { prompt: 'A lamp', duration: MUSE.seconds.least, resolution: MUSE.resolution, aspect_ratio: '9:16' }, line);

/** Before a key is kept. That there is no balance yet, or that the model is closed today, says nothing against the key. */
export async function checkKey(line: Line): Promise<void> {
  await lamp(line).catch((error: unknown) => {
    if (error instanceof HiggsfieldError && error.status !== 401 && !error.unclear) return;
    return told(error);
  });
}

/**
 * Whether a film could be made right now, asked of the provider itself: the
 * key, and that Muse Video 2 is open to this account where it is. They publish
 * no list of countries; an account that may not use it is refused here.
 */
export async function connection(database: Database, who: AuthContext | null, fetcher: Fetcher = fetch): Promise<Connection> {
  await requireFounder(database, who);
  return { ...(await reach(database, fetcher)), key: await keyState(database) };
}

async function reach(database: Database, fetcher: Fetcher): Promise<Link> {
  if (!mediaStorage()) return { open: false, reason: 'film.error.storage', detail: null };
  const line = await lineTo(database, fetcher);
  if (!line) return { open: false, reason: 'film.error.no_key', detail: null };
  try {
    const usd = await lamp(line);
    const usage = await spent(SPENT_DAYS, line).catch(() => null);
    return { open: true, perSecondUsd: usd / MUSE.seconds.least, spentUsd: usage?.usd ?? null };
  } catch (error) {
    if (isDomainError(error) || !(error instanceof HiggsfieldError)) throw error;
    return { open: false, reason: reasonFor(error), detail: error.detail || null };
  }
}
