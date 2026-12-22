/**
 * What the filming screen knows, apart from the camera: the shots and when each is due, how a video is cut
 * into the pieces the server takes, and what it may link to.
 */

/** Each shot: how long it lasts, and how much of the view the product should fill (wide and tall, as shares); null leaves the view free. */
export const SHOTS = [
  { seconds: 4, frame: { wide: 0.66, tall: 0.40 } },
  { seconds: 4, frame: { wide: 0.88, tall: 0.62 } },
  { seconds: 6, frame: null },
] as const;
export const GUIDED = SHOTS.reduce((sum, shot) => sum + shot.seconds, 0);
export const LEAST_SECONDS = 3;
export const MOST_SECONDS = 60;

/** When each shot begins, in seconds from the first. */
export const STARTS = SHOTS.map((_, i) => SHOTS.slice(0, i).reduce((sum, shot) => sum + shot.seconds, 0));

/** The shot that is due at this moment, or null once all of them have been made. */
export function shotAt(seconds: number): number | null {
  const due = STARTS.findLastIndex((start) => seconds >= start);
  return seconds >= GUIDED ? null : Math.max(0, due);
}

export const clockOf = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

export type Piece = { n: number; from: number; size: number };

/** The pieces the server expects: every one full but the last (platform/src/server/domains/mirador/upload.ts, partSize). */
export function piecesOf(bytes: number, each: number): Piece[] {
  const count = Math.max(1, Math.ceil(bytes / each));
  return Array.from({ length: count }, (_, i) => ({ n: i + 1, from: i * each, size: i + 1 < count ? each : bytes - each * (count - 1) }));
}

const TYPES: Record<string, string> = { mov: 'video/quicktime', webm: 'video/webm', '3gp': 'video/3gpp', mkv: 'video/x-matroska', m4v: 'video/x-m4v' };

/** What kind of file it is, by its ending; phones record mp4 unless they say otherwise. The server looks inside anyway. */
export const typeOf = (uri: string): string => TYPES[uri.split(/[?#]/)[0]!.split('.').pop()!.toLowerCase()] ?? 'video/mp4';

export type Thing = { type: string; id: string; title: string; price: string | null; image: string | null };
export type FilmData = { open: boolean; limits: { least: number; most: number; bytes: number; words: number }; links: Thing[] };

/** What the video says until its owner writes something better: what it is and what it costs. */
export const captionOf = (thing: Thing | null): string => (thing ? [thing.title, thing.price].filter(Boolean).join(' · ') : '');

const MB = 1024 * 1024;
export const megabytes = (bytes: number): number => bytes / MB;
