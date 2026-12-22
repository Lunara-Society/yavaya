import { useCallback, useEffect, useRef, useState } from 'react';
import { apiRequest, sessionToken } from '../../../mobile/src/business/api';
import { SERVER_URL } from '../../../mobile/src/core/env';
import { H } from '../words/hubs';

/**
 * The hubs' conversation with Yavaya's server (platform/src/app/api/mobile/v1). Every answer is either
 * the data or a sentence the member can read: the server writes its refusals in their language, and
 * silence means there was no connection.
 */
const V1 = '/api/mobile/v1';
const SLOW_MS = 15_000;

export type Reply<T> = { ok: true; data: T } | { ok: false; status: number; message: string };

export async function ask<T>(path: string, body?: unknown, method?: 'POST' | 'PATCH' | 'DELETE'): Promise<Reply<T>> {
  const verb = method ?? (body === undefined ? 'GET' : 'POST');
  const reply = await apiRequest(`${V1}${path}`, { method: verb, body, timeoutMs: SLOW_MS });
  const data = reply.body as (T & { message?: unknown }) | null;
  if (reply.ok && data) return { ok: true, data };
  const said = typeof data?.message === 'string' ? data.message : null;
  return { ok: false, status: reply.status, message: said ?? (reply.status === 0 ? H.offline : H.failed) };
}

/** Sends a form with photos. A slow signal gets a minute: a photo is worth waiting for. */
const PHOTO_MS = 60_000;

export async function sendForm<T>(path: string, fields: Record<string, string>, photos: ReadonlyArray<{ uri: string; name: string; type: string }>): Promise<Reply<T>> {
  const form = new FormData();
  Object.entries(fields).forEach(([key, value]) => form.append(key, value));
  // React Native sends a { uri, name, type } part as the file itself.
  photos.forEach((photo) => form.append('photos', photo as unknown as Blob));
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), PHOTO_MS);
  try {
    const response = await fetch(`${SERVER_URL}${path}`, { method: 'POST', headers: { accept: 'application/json', authorization: `Bearer ${sessionToken() ?? ''}` }, body: form, signal: stop.signal });
    const data = (await response.json().catch(() => null)) as (T & { ok?: boolean; message?: string }) | null;
    if (response.ok && data?.ok) return { ok: true, data };
    return { ok: false, status: response.status, message: data?.message ?? H.failed };
  } catch {
    return { ok: false, status: 0, message: H.offline };
  } finally {
    clearTimeout(timer);
  }
}

export type Loaded<T> = { data: T | null; message: string | null; loading: boolean; reload: () => void };

/** Reads one address when the screen opens, and again on `reload`. What was last read stays on screen meanwhile. */
export function useServer<T>(path: string | null, everyMs?: number): Loaded<T> {
  const [data, setData] = useState<T | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(path !== null);
  const turn = useRef(0);
  const reload = useCallback(() => {
    if (path === null) return;
    const mine = ++turn.current;
    setLoading(true);
    void ask<T>(path).then((reply) => {
      if (mine !== turn.current) return;
      setLoading(false);
      if (reply.ok) { setData(reply.data); setMessage(null); } else setMessage(reply.message);
    });
  }, [path]);
  useEffect(() => {
    reload();
    const timer = everyMs ? setInterval(reload, everyMs) : null;
    return () => { turn.current += 1; if (timer) clearInterval(timer); };
  }, [reload, everyMs]);
  return { data, message, loading, reload };
}
