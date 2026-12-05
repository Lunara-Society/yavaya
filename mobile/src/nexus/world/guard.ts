/**
 * The 3D room's safety net on the phone (AX-D052).
 *
 * The room draws through expo-gl, a path the web build never takes. App
 * 0.7.0 crashed there (a WebP picture reached the graphics driver as an empty
 * pointer). A crash inside the graphics driver cannot be caught, so this
 * remembers whether the last start on this app version reached its first
 * frames. If it never did, the app died there, and the home opens with its 2D
 * portals instead of crashing again, with a way to try the room once more.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';

const KEY = 'yavaya.gl3d.v1';
/** This phone once ran the room on this app version: pixels on screen and fast enough. */
const PROVEN_KEY = 'yavaya.gl3d.proven.v1';
const VERSION = Constants.expoConfig?.version ?? '0.0.0';
/** Longest note kept (an error message, cut short). */
const NOTE_MAX = 200;

type Mark = { stage: 'start' | 'ok' | 'failed'; version: string; note: string; at: number };

async function read(): Promise<Mark | null> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Mark) : null;
  } catch {
    return null;
  }
}

async function write(stage: Mark['stage'], note = ''): Promise<void> {
  try {
    const mark: Mark = { stage, version: VERSION, note: note.slice(0, NOTE_MAX), at: Date.now() };
    await AsyncStorage.setItem(KEY, JSON.stringify(mark));
  } catch {
    /* best-effort: without storage the room simply starts as before */
  }
}

/** May the room start? No, if the last start on this version never reached its first frames: the app died there. */
export async function mayStart(): Promise<boolean> {
  const last = await read();
  return !(last && last.stage === 'start' && last.version === VERSION);
}

/** Written before the room is drawn, and awaited, so a crash during start-up is remembered. */
export function starting(): Promise<void> {
  return write('start');
}

/** The room drew its first frames, or failed in a way the app caught. */
export function settled(ok: boolean, note = ''): Promise<void> {
  return write(ok ? 'ok' : 'failed', note);
}

/** The room left the screen before it settled (the member moved on): not a crash. */
export async function aborted(): Promise<void> {
  const last = await read();
  if (!last || last.stage !== 'start') return;
  try {
    await AsyncStorage.removeItem(KEY);
  } catch {
    /* best-effort */
  }
}

/** Has this phone already run the room well on this app version? Then a slow moment never switches the home to 2D. */
export async function isProven(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(PROVEN_KEY)) === VERSION;
  } catch {
    return false;
  }
}

/** Remember that the room drew and kept up on this phone and app version. */
export async function prove(): Promise<void> {
  try {
    await AsyncStorage.setItem(PROVEN_KEY, VERSION);
  } catch {
    /* best-effort: the next start simply measures again */
  }
}

/** A short, readable reason from anything thrown. */
export function reasonOf(e: unknown): string {
  return (e instanceof Error ? `${e.name}: ${e.message}` : String(e)).slice(0, NOTE_MAX);
}
