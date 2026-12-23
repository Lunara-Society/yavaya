import 'server-only';

/**
 * Higgsfield's official API (https://docs.higgsfield.ai/docs), as this server
 * calls it.
 *
 * The key goes into one header, to one host. It is never part of an address,
 * an error, a log line or an answer to the browser, and it is not sent along
 * when a file goes to the storage address that they hand out.
 */
const HOST = 'https://api.higgsfield.ai';
const ANSWER_WITHIN_MS = 30_000;
const UPLOAD_WITHIN_MS = 5 * 60_000;
/**
 * `KEY_ID:KEY_SECRET`. Try it: https://regex101.com/?regex=%5E%5B%5Cw-%5D%2B%3A%5B%5Cw-%5D%2B%24&testString=3f0c8a2e-5b7d%3Aa1b2c3
 */
const KEY = /^[\w-]+:[\w-]+$/;
/** What a request may be called: it becomes part of an address. */
const REQUEST_ID = /^[\w-]{8,64}$/;

export type Fetcher = typeof fetch;
/** The key and the way to reach them. Only key.ts makes one. */
export type Line = { readonly key: string; readonly fetcher: Fetcher };

/** The provider said no, or said nothing. `status` 0: nobody knows whether it was heard. */
export class HiggsfieldError extends Error {
  constructor(
    readonly status: number,
    readonly detail: string,
    readonly correlationId: string | null = null,
  ) {
    super(`higgsfield ${status}`);
    this.name = 'HiggsfieldError';
  }
  /** It may have been heard: only the same key may ask again. */
  get unclear(): boolean {
    return this.status === 0 || this.status === 500 || this.status === 502 || this.status === 504;
  }
}

/** The key in what was given: their console and guides also write it as `Key …`. */
export function keyIn(given: string | undefined): string | null {
  const key = given?.trim().replace(/^Key\s+/i, '');
  return key && KEY.test(key) ? key : null;
}

async function ask<T>({ key, fetcher }: Line, path: string, init: { method?: string; body?: unknown; once?: string } = {}): Promise<{ data: T; correlationId: string | null }> {
  let response: Response;
  try {
    response = await fetcher(`${HOST}/${path}`, {
      method: init.method ?? 'GET',
      headers: {
        Authorization: `Key ${key}`,
        ...(init.body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(init.once ? { 'Idempotency-Key': init.once } : {}),
      },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      signal: AbortSignal.timeout(ANSWER_WITHIN_MS),
      redirect: 'error',
    });
  } catch {
    // The reason can hold the address and headers of the call: it goes no further.
    throw new HiggsfieldError(0, 'no answer');
  }
  const correlationId = response.headers.get('x-correlation-id');
  const text = await response.text().catch(() => '');
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (!response.ok) {
    const detail = (data as { detail?: unknown } | null)?.detail;
    throw new HiggsfieldError(response.status, (typeof detail === 'string' ? detail : JSON.stringify(detail ?? '')).slice(0, 300), correlationId);
  }
  return { data: data as T, correlationId };
}

/** What it would cost, in dollars, for this account. Nothing is made and nothing is charged. */
export async function estimate(path: string, input: unknown, line: Line): Promise<number> {
  const { data } = await ask<{ usd?: string | number }>(line, `estimate/${path}`, { method: 'POST', body: input });
  const usd = Number(data?.usd);
  if (data?.usd === undefined || !Number.isFinite(usd) || usd < 0) throw new HiggsfieldError(502, 'no price');
  return usd;
}

/** Asks for a film. The same `once` with the same input never makes a second one. */
export async function submit(path: string, input: unknown, once: string, line: Line): Promise<{ requestId: string; correlationId: string | null }> {
  const { data, correlationId } = await ask<{ request_id?: string }>(line, path, { method: 'POST', body: input, once });
  if (!data?.request_id || !REQUEST_ID.test(data.request_id)) throw new HiggsfieldError(0, 'no request id', correlationId);
  return { requestId: data.request_id, correlationId };
}

export const PROVIDER_STATES = ['queued', 'in_progress', 'completed', 'failed', 'nsfw', 'canceled'] as const;
export type ProviderState = (typeof PROVIDER_STATES)[number];

export async function statusOf(requestId: string, line: Line): Promise<{ state: ProviderState; videoUrl: string | null; error: string | null }> {
  const { data } = await ask<{ status?: string; video?: { url?: string }; error?: unknown }>(line, `requests/${encodeURIComponent(requestId)}/status`);
  const state = PROVIDER_STATES.find((known) => known === data?.status);
  if (!state) throw new HiggsfieldError(502, 'unknown state');
  const url = data.video?.url;
  return { state, videoUrl: url?.startsWith('https://') ? url : null, error: typeof data.error === 'string' ? data.error.slice(0, 300) : null };
}

/** Only what has not begun can be stopped; what is stopped is given back. */
export async function cancel(requestId: string, line: Line): Promise<void> {
  await ask(line, `requests/${encodeURIComponent(requestId)}/cancel`, { method: 'POST' });
}

/** Lends them a file of ours for this film: they delete it on their own. Returns the address that a film can name. */
export async function lend(body: Buffer, contentType: string, line: Line): Promise<string> {
  const { data } = await ask<{ public_url?: string; upload_url?: string; upload_headers?: Record<string, string> }>(line, 'files/generate-upload-url', { method: 'POST', body: { content_type: contentType } });
  if (!data?.public_url?.startsWith('https://') || !data.upload_url?.startsWith('https://')) throw new HiggsfieldError(502, 'no upload address');
  let stored: Response;
  try {
    stored = await line.fetcher(data.upload_url, { method: 'PUT', headers: data.upload_headers ?? { 'Content-Type': contentType }, body: new Uint8Array(body), signal: AbortSignal.timeout(UPLOAD_WITHIN_MS), redirect: 'error' });
  } catch {
    throw new HiggsfieldError(0, 'upload failed');
  }
  if (!stored.ok) throw new HiggsfieldError(502, 'upload refused');
  return data.public_url;
}

export type Usage = { usd: number; since: string };

/**
 * What the account spent lately, by their own count. It is not a bill and can
 * be late, and it is all that their API tells about money: there is no address
 * for the balance itself.
 */
export async function spent(days: number, line: Line, now = new Date()): Promise<Usage> {
  const since = new Date(now.getTime() - days * 86_400_000).toISOString();
  const query = new URLSearchParams({ start: since, end: now.toISOString(), timeframe: 'day', limit: '100' });
  const { data } = await ask<{ time_series?: Array<{ results?: Array<{ cost?: string }> }> }>(line, `models/usage?${query}`);
  const costs = (data?.time_series ?? []).flatMap((bucket) => bucket.results ?? []).map((result) => Number(result.cost ?? 0));
  return { usd: costs.reduce((sum, cost) => sum + (Number.isFinite(cost) ? cost : 0), 0), since };
}
