/* eslint-disable ts-patterns/no-magic-numbers -- Android's fixed ApplicationExitInfo reason codes, named once in REASON */
/**
 * Turns Android's exit record and the last JavaScript fatal error into a short
 * report the owner can photograph (AX-D053). Pure: no React, no native calls.
 */

/** Android's ApplicationExitInfo reason codes used here. */
const REASON = { SIGNALED: 2, LOW_MEMORY: 3, CRASH: 4, CRASH_NATIVE: 5, ANR: 6, INITIALIZATION_FAILURE: 7, EXCESSIVE_RESOURCE_USAGE: 9 } as const;

/** Names for the reasons that mean the app did not close on its own terms. */
export const REASONS: Readonly<Record<number, string>> = {
  [REASON.SIGNALED]: 'SIGNALED',
  [REASON.LOW_MEMORY]: 'LOW_MEMORY',
  [REASON.CRASH]: 'CRASH (Java/Kotlin)',
  [REASON.CRASH_NATIVE]: 'CRASH_NATIVE',
  [REASON.ANR]: 'ANR (no respondía)',
  [REASON.INITIALIZATION_FAILURE]: 'INITIALIZATION_FAILURE',
  [REASON.EXCESSIVE_RESOURCE_USAGE]: 'EXCESSIVE_RESOURCE_USAGE',
};

/** Only these are crashes worth a report; the rest (closed by the member, updated, killed for memory) are not. */
export const CRASH_REASONS: ReadonlySet<number> = new Set([REASON.CRASH, REASON.CRASH_NATIVE, REASON.ANR, REASON.INITIALIZATION_FAILURE]);

/** Words that mark the lines of a tombstone worth reading first. */
const KEY_WORDS = ['abort', 'signal', 'sigsegv', 'sigabrt', 'fault', 'terminat', 'exception', 'error', '.so', 'cause'];
/** Lines shown before the full text. */
const KEY_LINES = 40;

export type Fatal = { message: string; stack: string; at: number; version: string };
export type Exit = { reason: number; description: string; timestamp: number; status: number; trace: string };

export function reasonName(reason: number): string {
  return REASONS[reason] ?? `reason ${reason}`;
}

/** The tombstone lines that say what crashed, in their original order, without repeats. */
export function keyLines(trace: string): string[] {
  const seen = new Set<string>();
  return trace
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => {
      const low = l.toLowerCase();
      if (seen.has(l) || !KEY_WORDS.some((w) => low.includes(w))) return false;
      seen.add(l);
      return true;
    })
    .slice(0, KEY_LINES);
}

/** The report text: what closed the app, the key lines, then everything. */
export function reportText(version: string, exit: Exit | null, fatal: Fatal | null): string {
  const parts: string[] = [`Yavaya ${version}`];
  if (exit) {
    parts.push(`Cierre: ${reasonName(exit.reason)} · ${new Date(exit.timestamp).toISOString()}`);
    if (exit.description) parts.push(`Descripción: ${exit.description}`);
    const key = keyLines(exit.trace);
    if (key.length) parts.push('Líneas clave:', ...key);
  }
  if (fatal) parts.push(`Error JS (${fatal.version}, ${new Date(fatal.at).toISOString()}): ${fatal.message}`, fatal.stack);
  if (exit?.trace) parts.push('— Registro completo —', exit.trace);
  return parts.join('\n');
}
