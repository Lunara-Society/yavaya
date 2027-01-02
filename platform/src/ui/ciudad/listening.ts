import { QUIET } from './quiet';

/**
 * Whether the city is heard (sound.ts), for its two buttons: the one over the city and the one in the menu of every page. Since
 * 2 January 2027 the first click of whoever comes turns it on, as the owner asked; a browser lets nothing sound before one. Whoever
 * turns it off is not asked again: it is kept in that browser, and only a button turns it on after that.
 */
const OFF = 'yav_sin_sonido';
let on = false;
const ears = new Set<() => void>();
/** The buttons are told after the click, and not in the middle of it: told at once, the page was drawn again before the click had arrived, and the first touch on "Explora la ciudad" opened nothing. */
const tell = (next: boolean) => { on = next; window.setTimeout(() => { for (const one of ears) one(); }); };

export const listening = { get: (): boolean => on, none: (): boolean => false, follow: (one: () => void): (() => void) => { ears.add(one); return () => { ears.delete(one); }; } };

/** Called in the same instant as somebody presses: some telephones let a sound begin only then, and the rest of it may come after. */
function begin(): void {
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

/** Where a telephone that sounds could hurt somebody, or disturb whoever prays or is ill: nothing begins there, nor with a click that goes there. */
const PRIVATE = ['violeta', 'salud', 'sanctuary', 'llego'] as const;
/** What has its own sound, or listens: Roxi, the films, the music of a greeting, the worlds in depth, and the rooms of the team and of an account. */
const ITS_OWN = ['roxi', 'mirador', 'video', 'cine', 'guia', 'felicita', 'play', 'first-light', 'estudio', 'share', 'media', 'admin', 'account', 'settings', 'login', 'register', 'oauth', 'auth'] as const;
const first = (path: string): string => path.replace(/^\/en(?=\/|$)/, '').split('/')[1] ?? '';
export const begins = (path: string, towards?: string): boolean => {
  const silent: readonly string[] = [...PRIVATE, ...ITS_OWN];
  return !silent.includes(first(path)) && !(PRIVATE as readonly string[]).includes(towards === undefined ? '' : first(towards));
};

/** Waits for the first click. Nothing happens with the one that is for a button of the sound or of the movement (`data-ear`): those do what they say. */
export function firstClick(): () => void {
  const quiet = () => { try { return localStorage.getItem(OFF) === '1' || localStorage.getItem(QUIET) === '1'; } catch { return false; } };
  const click = (event: MouseEvent) => {
    const it = event.target as Element | null;
    if (on || !event.isTrusted || it?.closest?.('[data-ear]')) return;
    const link = it?.closest?.('a[href]') as HTMLAnchorElement | null;
    if (!quiet() && begins(location.pathname, link?.origin === location.origin ? link.pathname : undefined)) begin();
  };
  document.addEventListener('click', click, true);
  return () => document.removeEventListener('click', click, true);
}

/** The button in the menu, which the server has written (ui/plaza/frame.tsx): until it can do something, it is not seen. */
export function inMenu(): () => void {
  const it = document.getElementById('cy-ear');
  if (!it) return () => {};
  const show = () => it.setAttribute('aria-pressed', String(on));
  const press = () => choose(!on);
  show(); it.classList.add('is-ready'); it.addEventListener('click', press); ears.add(show);
  return () => { it.removeEventListener('click', press); ears.delete(show); };
}
