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

// The square film contains intentional detail shots. Establish the whole
// bike first and return to the same rider before the final exhaust close-up.
// Both dissolves follow the playhead, so pausing also freezes the dissolve.
export function courierOpacity(seconds:number, duration:number) {
  const start = (1.6 - seconds) / .52;
  const end = duration > 4 ? (seconds - duration + 2.2) / .55 : 0;
  return Math.max(0, Math.min(1, Math.max(start, end)));
}

// Let an outgoing sentence fade before the new district owns the speaker.
// An explicit mute, call, background or lock still silences it immediately.
export const handoffMs = 160;
export function outgoingVolume(elapsed:number) {
  const left = Math.max(0, Math.min(1, 1 - elapsed / handoffMs));
  return left * left;
}

// Leave room for the title, transport and first district action. Fit the
// entire 9:16 frame even on a narrow phone or with larger system text.
export function sanctuaryHeight(width:number, height:number, fontScale:number) {
  const available = height * (fontScale > 1.25 || height < 650 ? .45 : .54);
  return Math.max(1, Math.floor(Math.min(570, available, (width - 40) * 16 / 9)));
}
