import { FINISHES, SHAPES, STILL_EXPOSURES, TINTS, type Finish, type SetKey, type ShapeKey, type TintKey } from '@/config/studio-3d';
import { createCaptions, type Captions } from './captions';
import { SANS, SERIF } from './ink';
import { createLens, type Stage } from './lens';
import { loadFaces } from './letters';
import { filmIt, photograph, type Made } from './make';
import { createKit, type Kit } from './matter';
import { mixSound, type Tune } from './music';
import { SETS } from './sets';
import type { Order } from './sets/types';

/**
 * The studio behind its buttons: it keeps one set in front of the camera,
 * plays it, lets it settle when nobody touches anything, and films it. All of
 * it, and three.js with it, is only fetched by whoever is inside.
 */
export type Choice = { set: SetKey; tint: TintKey; shape: ShapeKey; seconds: number; words: Order['words']; photos: readonly HTMLCanvasElement[] };
export type Sound = { tune: Tune; voice: AudioBuffer | null };
type Hooks = { onTime(t: number): void; onPlaying(playing: boolean): void; onBroken(): void };

/** The short side of the picture while choosing. */
const LOOK = 540;
/** After how many exposures a picture that is only looked at is left alone. */
const SETTLED = 48;
/** Letters of ours that the labels are drawn with, before anything is drawn. */
const FONTS = [`640 40px ${SERIF}`, `400 40px ${SERIF}`, `600 40px ${SANS}`, `700 40px ${SANS}`, `800 40px ${SANS}`];

export type Workshop = Awaited<ReturnType<typeof openWorkshop>>;

export async function openWorkshop(canvas: HTMLCanvasElement, hooks: Hooks) {
  const faces = await loadFaces();
  await Promise.all(FONTS.map((font) => document.fonts.load(font, 'Aá').catch(() => [])));
  const lens = createLens(canvas);
  let choice: Choice | null = null;
  let kit: Kit | null = null;
  let stage: Stage | null = null;
  let captions: Captions | null = null;
  let frame = 0;
  let busy = false;
  let gone = false;
  let playing: { began: number; source: AudioBufferSourceNode | null } | null = null;
  let still = { t: 0, exposures: 0 };
  let speaker: AudioContext | null = null;
  let mixed: { key: string; voice: AudioBuffer | null; sound: AudioBuffer } | null = null;

  const lost = (event: Event) => { event.preventDefault(); gone = true; cancelAnimationFrame(frame); hooks.onBroken(); };
  canvas.addEventListener('webglcontextlost', lost);

  const size = () => {
    const { width, height } = SHAPES[choice!.shape];
    const k = LOOK / Math.min(width, height);
    return [Math.round(width * k), Math.round(height * k)] as const;
  };
  const letter = (t: number) => {
    const [w, h] = size();
    const sheet = captions!.draw(t, w, h);
    if (sheet) lens.write(sheet);
  };
  const silence = () => {
    if (!playing) return;
    playing.source?.stop();
    playing = null;
    hooks.onPlaying(false);
  };

  const turn = () => {
    if (busy || gone || !stage || !choice) return;
    frame = requestAnimationFrame(turn);
    if (playing) {
      const t = playing.source ? speaker!.currentTime - playing.began : performance.now() / 1000 - playing.began;
      if (t >= choice.seconds) {
        silence();
        still = { t: choice.seconds - 1 / 30, exposures: 0 };
        hooks.onTime(choice.seconds);
        return;
      }
      lens.glance(Math.max(0, t));
      letter(Math.max(0, t));
      lens.develop(Math.round(t * 30));
      hooks.onTime(Math.max(0, t));
      return;
    }
    if (document.hidden || still.exposures >= SETTLED) return;
    if (still.exposures === 0) {
      lens.glance(still.t);
      letter(still.t);
      lens.develop(1);
      still.exposures = 1;
      return;
    }
    // The quick look goes, and the real light comes in little by little.
    if (still.exposures === 1) lens.open();
    lens.expose(still.t, still.exposures - 1);
    still.exposures += 1;
    if (still.exposures > 7) lens.develop(1);
  };
  const go = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(turn); };

  const show = (t: number) => {
    silence();
    still = { t: Math.min(Math.max(0, t), (choice?.seconds ?? 1) - 1 / 30), exposures: 0 };
    go();
  };

  const soundOf = async ({ tune, voice }: Sound): Promise<AudioBuffer | null> => {
    if (tune === 'none' && !voice) return null;
    const cues = stage!.cues ?? [];
    const key = JSON.stringify([tune, choice!.seconds, cues]);
    if (mixed?.key === key && mixed.voice === voice) return mixed.sound;
    const sound = await mixSound({ tune, seconds: choice!.seconds, cues, voice });
    mixed = { key, voice, sound };
    return sound;
  };

  /** Everything stops while something is being made, and comes back after it. */
  const alone = async <T>(work: () => Promise<T>): Promise<T> => {
    silence();
    cancelAnimationFrame(frame);
    busy = true;
    type Lock = { release(): Promise<void> };
    // Asked for and not waited for: some browsers never answer, and the film is made all the same.
    const lock = (navigator as Navigator & { wakeLock?: { request(kind: 'screen'): Promise<Lock> } }).wakeLock?.request('screen').catch(() => null);
    try {
      return await work();
    } finally {
      void lock?.then((held) => held?.release()).catch(() => undefined);
      busy = false;
      if (!gone && choice) {
        lens.resize(...(size() as [number, number]));
        captions = createCaptions(choice.set, orderOf(choice));
        show(choice.seconds);
      }
    }
  };
  const orderOf = (own: Choice): Order => ({ words: own.words, photos: own.photos, tint: TINTS[own.tint], seconds: own.seconds, aspect: SHAPES[own.shape].width / SHAPES[own.shape].height });

  return {
    /** Builds the set again with what was chosen. `t`: which moment to stay at. */
    set(next: Choice, t: number) {
      if (busy || gone) return;
      silence();
      choice = next;
      stage?.dispose();
      kit?.dispose();
      kit = createKit(lens.renderer, lens.sharpest);
      const order = orderOf(next);
      stage = SETS[next.set](kit, faces, order);
      captions = createCaptions(next.set, order);
      lens.resize(...(size() as [number, number]));
      lens.write(null);
      lens.enter(stage);
      lens.makeRoom(...captions.needs(...size()), next.seconds);
      show(t);
    },
    show,
    async play(sound: Sound) {
      if (!stage || busy) return;
      silence();
      // Asked for inside the tap: a telephone lets nothing sound otherwise.
      speaker ??= new AudioContext();
      await speaker.resume();
      const heard = await soundOf(sound);
      if (busy || gone) return;
      const source = heard ? speaker.createBufferSource() : null;
      if (source) { source.buffer = heard; source.connect(speaker.destination); source.start(); }
      playing = { began: source ? speaker.currentTime : performance.now() / 1000, source };
      hooks.onPlaying(true);
      go();
    },
    stop: () => show(still.t || (choice?.seconds ?? 0)),
    film: (sound: Sound, finish: Finish, signal: AbortSignal, onPicture: (done: number, all: number) => void): Promise<Made> => alone(async () => {
      const own = choice!;
      const { width, height } = SHAPES[own.shape];
      return filmIt({ lens, canvas, captions: createCaptions(own.set, orderOf(own)), width, height, seconds: own.seconds, exposures: FINISHES[finish], sound: await soundOf(sound), signal, onPicture });
    }),
    photograph: (t: number, signal: AbortSignal, onPicture: (done: number, all: number) => void): Promise<Made> => alone(async () => {
      const own = choice!;
      const { width, height } = SHAPES[own.shape];
      return photograph({ lens, canvas, captions: createCaptions(own.set, orderOf(own)), width, height, at: Math.min(t, own.seconds - 1 / 30), exposures: STILL_EXPOSURES, signal, onPicture });
    }),
    close() {
      gone = true;
      silence();
      cancelAnimationFrame(frame);
      canvas.removeEventListener('webglcontextlost', lost);
      stage?.dispose();
      kit?.dispose();
      lens.dispose();
      void speaker?.close();
    },
  };
}
