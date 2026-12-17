export type Film = 'poster' | 'playing' | 'paused' | 'finished' | 'error';
type Action = 'autoplay' | 'toggle' | 'ended' | 'stop' | 'error' | 'pause';

/** Never resume a paused clip because an async preference check just returned. */
export function changeFilm(state: Film, action: Action): Film {
  switch (action) {
    case 'error': return 'error';
    case 'stop': return state === 'error' ? state : 'finished';
    case 'ended': return state === 'playing' || state === 'paused' ? 'finished' : state;
    case 'autoplay': return state === 'poster' ? 'playing' : state;
    case 'pause': return state === 'playing' ? 'paused' : state;
    case 'toggle': return state === 'error' ? state : state === 'playing' ? 'paused' : 'playing';
  }
}

export function shouldPlay(film: Film, foreground: boolean, browsing: boolean) {
  return film === 'playing' && foreground && !browsing;
}
