/**
 * Node.js functions some libraries expect and React Native does not have (AX-D054).
 * Imported by index.ts right after the start mark, before anything else loads.
 *
 * three.js 0.187's CommonJS entry, which @react-three/fiber/native requires,
 * starts with `process.emitWarning(...)`. React Native's `process` has no
 * emitWarning, so loading the 3D room threw "undefined is not a function" and
 * closed the app (app 0.7.2's crash report).
 */
type ProcessLike = { emitWarning?: unknown };

/** Stands in for Node's emitWarning: a library's deprecation notice has nothing to show a member. */
export function silentEmitWarning(): void {
  /* intentionally silent */
}

/** True when `proc` exists but cannot emit warnings, as in React Native. */
export function needsEmitWarning(proc: ProcessLike | undefined): proc is ProcessLike {
  return proc !== undefined && proc !== null && typeof proc.emitWarning !== 'function';
}

const runtimeProcess = (globalThis as { process?: ProcessLike }).process;
if (needsEmitWarning(runtimeProcess)) runtimeProcess.emitWarning = silentEmitWarning;
