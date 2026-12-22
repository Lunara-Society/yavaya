import { fetch } from 'expo/fetch';
import { File } from 'expo-file-system';
import { apiRequest, sessionToken } from '../../../mobile/src/business/api';
import { SERVER_URL } from '../../../mobile/src/core/env';
import { failed as noteFailure } from '../alerts/health';
import { PUBLISH as W } from '../words/film';
import { piecesOf, typeOf, type Piece } from './filmFacts';

/**
 * A video on its way to the Mirador, through the same door as the website's (platform/docs/mirador/README.md,
 * "Upload"): begun, sent in pieces, and closed with its words. A signal that drops costs one piece, sent
 * again, never the whole video. Only the member's press on "Publicar" gets here.
 */
const ROOT = `${SERVER_URL}/api/mirador`;
const TRIES = 4;
const REST_MS = 1500;
const LOOK_MS = 4000;
const LOOKS = 45;

export type Words = { caption: string; link: { type: string; id: string } | null };
export type Sent = { ok: true; id: string } | { ok: false; message: string; stopped?: true };
type Answer = { ok?: boolean; error?: string; videoId?: string; partBytes?: number; detailsError?: string | null };

const said = (answer: Answer | null, status: number): string => W.refused[answer?.error ?? ''] ?? (status === 0 ? `${W.failed}` : W.failed);
const rest = (ms: number) => new Promise<void>((resolve) => { setTimeout(resolve, ms); });

/** One request with the member's session. Mirador's routes also ask where it comes from: from our own site. */
async function call(path: string, method: 'POST' | 'PUT' | 'DELETE', body: Uint8Array<ArrayBuffer> | object | null, signal: AbortSignal): Promise<{ status: number; answer: Answer | null }> {
  const raw = body instanceof Uint8Array;
  try {
    const response = await fetch(`${ROOT}${path}`, {
      method,
      signal,
      headers: { accept: 'application/json', origin: SERVER_URL, authorization: `Bearer ${sessionToken() ?? ''}`, 'content-type': raw ? 'application/octet-stream' : 'application/json' },
      body: raw ? body : JSON.stringify(body ?? {}),
    });
    return { status: response.status, answer: (await response.json().catch(() => null)) as Answer | null };
  } catch {
    return { status: 0, answer: null };
  }
}

/** A refusal is final; silence and a server that is busy are worth another try. */
const worthAnother = (status: number) => status === 0 || status === 429 || status >= 500;

async function sendPiece(id: string, file: File, piece: Piece, signal: AbortSignal, left = TRIES): Promise<string | null> {
  const handle = file.open();
  handle.offset = piece.from;
  const bytes = await handle.readBytes(piece.size).finally(() => handle.close());
  const { status, answer } = await call(`/uploads/${id}/parts/${piece.n}`, 'PUT', bytes, signal);
  if (answer?.ok) return null;
  if (signal.aborted || !worthAnother(status) || left <= 1) return said(answer, status);
  await rest(REST_MS * (TRIES - left + 1));
  return sendPiece(id, file, piece, signal, left - 1);
}

export async function sendVideo(uri: string, words: Words, tell: (part: number) => void, signal: AbortSignal): Promise<Sent> {
  const file = new File(uri);
  const bytes = file.size;
  if (!file.exists || !bytes) return { ok: false, message: W.refused['mirador.error.not_video']! };
  const begun = await call('/uploads', 'POST', { bytes, type: typeOf(uri) }, signal);
  const id = begun.answer?.videoId;
  if (!begun.answer?.ok || !id || !begun.answer.partBytes) return stopped(signal) ?? { ok: false, message: said(begun.answer, begun.status) };

  const drop = async (message: string): Promise<Sent> => {
    // What has already arrived is thrown away, also when the member changed their mind.
    await call(`/uploads/${id}`, 'DELETE', null, new AbortController().signal);
    return stopped(signal) ?? { ok: false, message };
  };
  const pieces = piecesOf(bytes, begun.answer.partBytes);
  const problem = await pieces.reduce<Promise<string | null>>(async (before, piece) => {
    const wrong = await before;
    if (wrong !== null || signal.aborted) return wrong ?? '';
    const refused = await sendPiece(id, file, piece, signal);
    if (refused === null) tell((piece.from + piece.size) / bytes);
    return refused;
  }, Promise.resolve(null));
  if (problem !== null) return drop(problem || W.failed);

  const closed = await call(`/uploads/${id}/complete`, 'POST', { details: { ...words, publish: true } }, signal);
  if (!closed.answer?.ok) return drop(said(closed.answer, closed.status));
  // The video is in, but its words were refused (an advert sold meanwhile): it is not published, and the member hears why.
  if (closed.answer.detailsError) return { ok: false, message: W.refused[closed.answer.detailsError] ?? W.failed };
  return { ok: true, id };
}

const stopped = (signal: AbortSignal): Sent | null => (signal.aborted ? { ok: false, message: '', stopped: true } : null);

export type Look = { state: 'live' | 'slow' } | { state: 'failed'; message: string };

/** Waits for the server to have it ready for every phone. It goes up by itself: closing the screen loses nothing. */
export async function untilLive(id: string, signal: AbortSignal, looks = LOOKS): Promise<Look | null> {
  if (signal.aborted) return null;
  if (looks === 0) return { state: 'slow' };
  const reply = await apiRequest(`/api/mirador/videos/${id}`);
  const video = (reply.body as { video?: { status?: string; failureReason?: string | null } } | null)?.video;
  if (video?.status === 'ready') return { state: 'live' };
  if (video?.status === 'failed') {
    noteFailure(new Error(video.failureReason ?? 'failed'), 'film-prepare');
    return { state: 'failed', message: W.refused[video.failureReason ?? ''] ?? W.failed };
  }
  await rest(LOOK_MS);
  return untilLive(id, signal, looks - 1);
}
