import { File, Paths } from 'expo-file-system';
import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * What stays on this phone and nowhere else: pains, medicines, prices, drafts. Each is one small file
 * in the app's own private folder, which no other app can read and Android's backup leaves out
 * (app.json, allowBackup). Yavaya's server never receives any of it.
 */
const file = (name: string) => new File(Paths.document, `yavaya-${name}.json`);

/** What was saved, or `start` when nothing was or it cannot be read. */
export function readLocal<T>(name: string, start: T): T {
  try {
    const saved = file(name);
    return saved.exists ? (JSON.parse(saved.textSync()) as T) : start;
  } catch {
    return start;
  }
}

/** Saves, and says whether it could: a full phone cannot. */
export function writeLocal(name: string, value: unknown): boolean {
  try {
    const place = file(name);
    if (!place.exists) place.create();
    place.write(JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function forgetLocal(name: string): void {
  try {
    const saved = file(name);
    if (saved.exists) saved.delete();
  } catch {
    // Nothing was there, which is what was wanted.
  }
}

/** A value kept on the phone. Writes wait a moment, so typing does not write once per letter. */
const WRITE_PAUSE_MS = 400;

export function useLocal<T>(name: string, start: T): [T, (next: T | ((before: T) => T)) => void] {
  const [value, setValue] = useState<T>(() => readLocal(name, start));
  const pending = useRef<{ timer: ReturnType<typeof setTimeout>; value: T } | null>(null);
  const flush = useCallback(() => {
    if (!pending.current) return;
    clearTimeout(pending.current.timer);
    writeLocal(name, pending.current.value);
    pending.current = null;
  }, [name]);
  const change = useCallback((next: T | ((before: T) => T)) => {
    setValue((before) => {
      const after = typeof next === 'function' ? (next as (before: T) => T)(before) : next;
      if (pending.current) clearTimeout(pending.current.timer);
      pending.current = { value: after, timer: setTimeout(flush, WRITE_PAUSE_MS) };
      return after;
    });
  }, [flush]);
  // Leaving the screen saves what was still waiting.
  useEffect(() => flush, [flush]);
  return [value, change];
}
