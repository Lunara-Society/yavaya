import type {WallCue,Subject} from './studioActions.ts';
import type {Film} from './playback.ts';

// Only the Studio owns an ongoing projection. Embedded films (including the
// sanctuary replay) and showroom players keep their own one-shot transport.
export function studioLoop(studio:boolean, key:string, autoStart:boolean) {
  return studio && autoStart && key!=='santuario' && key!=='aprender';
}

export function studioEntry(at:WallCue|undefined, autoStart:boolean):Film {
  return autoStart && at?.paused ? 'paused' : 'poster';
}

// A selected item stays the same while someone reads or taps. Replay the
// moving part of the original edit, leaving headroom before the next cut.
export function productLoop(subject:Subject, duration:number) {
  if (!(Math.abs(duration-29)<.25)) return null;
  if (subject==='moto') return {from:10.4,until:23.65};
  if (subject==='zapatos') return {from:4.36,until:6.82};
  return null;
}
export function productSeek(subject:Subject, seconds:number, duration:number) {
  const clip=productLoop(subject,duration);
  if (!clip || !Number.isFinite(seconds)) return null;
  // Let the opening wireframe finish when selected during assembly.
  const first=subject==='moto'?7.77:3.93;
  return seconds<first || seconds>=clip.until ? clip.from : null;
}
