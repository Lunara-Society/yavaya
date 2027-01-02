/** They asked for quiet, here or in their telephone. Kept in that browser only. */
export const QUIET = 'yav_quieto';

export function keptQuiet(): boolean {
  let kept = false;
  try { kept = localStorage.getItem(QUIET) === '1'; } catch { /* Without it, they are asked again. */ }
  return kept || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
export function keepQuiet(quiet: boolean): void {
  try { if (quiet) localStorage.setItem(QUIET, '1'); else localStorage.removeItem(QUIET); } catch { /* It lasts while the page does. */ }
}
/** Somebody saving data, or with little signal, is not sent what only moves. */
export function sparing(): boolean {
  const link = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  return Boolean(link?.saveData) || /2g/.test(link?.effectiveType ?? '');
}
/** When the page is whole and nobody is waiting for anything: what only moves comes then. */
export async function afterwards(): Promise<void> {
  await new Promise<void>((ready) => (document.readyState === 'complete' ? ready() : window.addEventListener('load', () => ready(), { once: true })));
  await new Promise<void>((ready) => ('requestIdleCallback' in window ? requestIdleCallback(() => ready(), { timeout: 1500 }) : setTimeout(ready, 300)));
}
