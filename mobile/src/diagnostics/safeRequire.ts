/**
 * Loads a module so that a fault while it first runs becomes an ordinary error (AX-D054).
 *
 * In a release build, Metro's `require` reports any error thrown while a module
 * first runs as fatal (`guardedLoadModule` → `ErrorUtils.reportFatalError`), and
 * React Native closes the app before a surrounding try/catch ever sees it. While
 * `load` runs, the fatal handler is swapped for one that only keeps the error;
 * the error is then thrown here, where the caller's catch can fall back.
 */
type Handler = (error: unknown, isFatal?: boolean) => void;
type ErrorUtilsLike = { getGlobalHandler(): Handler; setGlobalHandler(h: Handler): void };

function asError(e: unknown): Error {
  return e instanceof Error ? e : new Error(String(e));
}

export function loadSafely<T>(
  load: () => T,
  utils: ErrorUtilsLike | undefined = (globalThis as { ErrorUtils?: ErrorUtilsLike }).ErrorUtils,
): T {
  if (!utils) return load();
  const previous = utils.getGlobalHandler();
  const fault: { reported: boolean; error: unknown } = { reported: false, error: null };
  utils.setGlobalHandler((error) => {
    if (fault.reported) return;
    fault.reported = true;
    fault.error = error;
  });
  let value: T | undefined;
  try {
    value = load();
  } catch (e) {
    if (!fault.reported) {
      fault.reported = true;
      fault.error = e;
    }
  } finally {
    utils.setGlobalHandler(previous);
  }
  if (fault.reported) throw asError(fault.error);
  return value as T;
}
