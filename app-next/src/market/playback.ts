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

type ScreenAudio = {
  active: boolean;
  paused: boolean;
  ended: boolean;
  error: boolean;
  sound: boolean;
  muted: boolean;
  speaking: boolean;
  screenReader: boolean | null;
  readerChose: boolean;
};

/** Hold the opening words at the playhead until the greeting finishes. A deliberate mute can still play. */
export function screenPlayback(state: ScreenAudio) {
  const {active, paused, ended, error, sound, muted, speaking, screenReader, readerChose} = state;
  const wantsAudio = sound && !muted && (screenReader === false || readerChose);
  const soundOn = wantsAudio && !speaking;
  const motion = active && !paused && !ended && !error && screenReader !== null && !(wantsAudio && speaking);
  return {motion, soundOn, audible: motion && soundOn};
}

/** A paused or deliberately muted reel must not expose the presenter soundtrack beneath it. */
export function stageSound(sound: boolean, calling: boolean, reserved: boolean, visible: boolean) {
  return sound && !calling && !(visible && reserved);
}
