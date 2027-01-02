/**
 * Whether the city is heard (sound.ts), for its two buttons: the one over the city and the one in the menu of every page. Since
 * 2 January 2027 the first click of whoever comes turns it on, as the owner asked; a browser lets nothing sound before one. Whoever
 * turns it off is not asked again: it is kept in that browser, and only a button turns it on after that.
 */
export const OFF = 'yav_sin_sonido';
let on = false;
const ears = new Set<() => void>();
/** The buttons are told after the click, and not in the middle of it: told at once, the page was drawn again before the click had arrived, and the first touch on "Explora la ciudad" opened nothing. */
const tell = (next: boolean) => { on = next; window.setTimeout(() => { for (const one of ears) one(); }); };

export const listening = { get: (): boolean => on, none: (): boolean => false, follow: (one: () => void): (() => void) => { ears.add(one); return () => { ears.delete(one); }; } };

/** Called in the same instant as somebody presses: some telephones let a sound begin only then, and the rest of it may come after. */
export function begin(): void {
  let at: AudioContext;
  try { at = new AudioContext(); } catch { return; }
  tell(true);
  void import('./sound').then(({ listen }) => { if (on) listen(at); else void at.close(); }).catch(() => { void at.close(); tell(false); });
}
/** One of its buttons was pressed, and what they chose is kept. */
export function choose(next: boolean): void {
  try { if (next) localStorage.removeItem(OFF); else localStorage.setItem(OFF, '1'); } catch { /* It lasts while the page does. */ }
  if (next) { if (!on) begin(); return; }
  tell(false);
  void import('./sound').then(({ hush }) => { if (!on) hush(); });
}
