import { begin, choose, listening, OFF } from './listening';
import { QUIET } from './quiet';

/** Where a telephone that sounds could hurt somebody, or disturb whoever prays or is ill: nothing begins there, nor with a click that goes there. */
const PRIVATE = ['violeta', 'salud', 'sanctuary', 'llego'] as const;
/** What has its own sound, or listens: Roxi, the films, the music of a greeting, the worlds in depth, and the rooms of the team and of an account. */
const ITS_OWN = ['roxi', 'mirador', 'video', 'cine', 'guia', 'felicita', 'play', 'first-light', 'estudio', 'share', 'media', 'admin', 'account', 'settings', 'login', 'register', 'oauth', 'auth'] as const;
const first = (path: string): string => path.replace(/^\/en(?=\/|$)/, '').split('/')[1] ?? '';
export const isPrivate = (path: string): boolean => (PRIVATE as readonly string[]).includes(first(path));
/** They turned the sound off, or stopped the movement: kept, and asked by what is heard and by what is felt (felt.ts). */
export const calm = (): boolean => { try { return localStorage.getItem(OFF) === '1' || localStorage.getItem(QUIET) === '1'; } catch { return false; } };
export const begins = (path: string, towards?: string): boolean => {
  const silent: readonly string[] = [...PRIVATE, ...ITS_OWN];
  return !silent.includes(first(path)) && !(towards !== undefined && isPrivate(towards));
};

/** Waits for the first click. Nothing happens with the one that is for a button of the sound or of the movement (`data-ear`): those do what they say. */
export function firstClick(): () => void {
  const click = (event: MouseEvent) => {
    const it = event.target as Element | null;
    if (listening.get() || !event.isTrusted || it?.closest?.('[data-ear]')) return;
    const link = it?.closest?.('a[href]') as HTMLAnchorElement | null;
    if (!calm() && begins(location.pathname, link?.origin === location.origin ? link.pathname : undefined)) begin();
  };
  document.addEventListener('click', click, true);
  return () => document.removeEventListener('click', click, true);
}

/** The button in the menu, which the server has written (ui/plaza/frame.tsx): until it can do something, it is not seen. */
export function inMenu(): () => void {
  const it = document.getElementById('cy-ear');
  if (!it) return () => {};
  const show = () => it.setAttribute('aria-pressed', String(listening.get()));
  const press = () => choose(!listening.get());
  show(); it.classList.add('is-ready'); it.addEventListener('click', press);
  const unfollow = listening.follow(show);
  return () => { it.removeEventListener('click', press); unfollow(); };
}
