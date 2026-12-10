import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { Platform } from 'react-native';
import { admit, audioModeFor, effectiveGain, fadeSteps, type Voice } from './mix.ts';
import { SOUNDS, type SoundName } from './sounds';

/**
 * The audio engine. Players are created once and reused (low latency); at most
 * three interface sounds at once, by priority; Roxi's voice ducks everything
 * else; fades are stepped at ~60 Hz. Sound respects the silent switch on iOS
 * and the media volume on Android (`audioModeFor`), and mixes with other apps'
 * audio instead of stopping it. Nothing plays in the background. Audio is never
 * required to use any function.
 */
type Slot = { player: AudioPlayer; voice: Voice | null; base: number };

const slots = new Map<SoundName, Slot>();
let enabled = true;
let master = 0.6;
let ducked = false;
let serial = 0;
let ready = false;

export async function initAudio(): Promise<void> {
  if (ready) return;
  ready = true;
  try {
    await setAudioModeAsync(audioModeFor(Platform.OS));
  } catch {
    /* audio mode is best-effort */
  }
  for (const [name, def] of Object.entries(SOUNDS) as [SoundName, (typeof SOUNDS)[SoundName]][]) {
    try {
      const player = createAudioPlayer(def.file);
      player.volume = 0;
      slots.set(name, { player, voice: null, base: def.gain });
    } catch {
      /* a missing sound never breaks the interface */
    }
  }
}

export function setAudioPrefs(on: boolean, volume: number) {
  enabled = on;
  master = Math.max(0, Math.min(1, volume));
  if (!on) {
    slots.forEach((s) => stop(s));
    quietWorld();
  }
}

function stop(slot: Slot) {
  try {
    slot.player.pause();
  } catch {
    /* already stopped */
  }
  slot.voice = null;
}

const activeVoices = () => [...slots.values()].flatMap((s) => (s.voice ? [s.voice] : []));

export function playSound(name: SoundName): void {
  if (!enabled || master === 0) return;
  const slot = slots.get(name);
  if (!slot) return;
  const voice: Voice = { id: (serial += 1), priority: SOUNDS[name].priority, startedAt: Date.now() };
  const evict = admit(activeVoices().filter((v) => v !== slot.voice), voice);
  if (evict === null) return;
  evict.forEach((v) => slots.forEach((s) => s.voice?.id === v.id && stop(s)));
  slot.voice = voice;
  slot.player.volume = effectiveGain(slot.base, master, ducked);
  void slot.player.seekTo(0).then(() => slot.player.play()).catch(() => undefined);
  setTimeout(() => {
    if (slot.voice?.id === voice.id) slot.voice = null;
  }, 2500);
}

/** Fades a playing sound out (used when an animation is interrupted). */
export function fadeOut(name: SoundName, ms = 160): void {
  const slot = slots.get(name);
  if (!slot?.voice) return;
  const steps = fadeSteps(slot.player.volume, 0, ms);
  steps.forEach((v, i) => setTimeout(() => (slot.player.volume = Math.max(0, Math.min(1, v))), (i * 1000) / 60));
  setTimeout(() => stop(slot), ms + 20);
}

/** Roxi speaking: everything else drops to a quarter until she stops. */
export function setDucked(on: boolean): void {
  ducked = on;
  slots.forEach((s) => {
    if (s.voice) s.player.volume = effectiveGain(s.base, master, ducked);
  });
  const now = decks[live];
  if (now) now.volume = effectiveGain(WORLD_GAIN, master, ducked);
}

/*
 * The world in front's own sound (AX-D073). Two players take turns, so the
 * next world fades in while the last one fades out instead of being cut.
 * Quieter than the interface sounds, the same setting and silent mode: about
 * 6 dB under them as heard (the clips are levelled to -25 dB RMS, the interface
 * sounds sit near -18.5 dB; at 0.5 the worlds were 10 dB under, faint on a phone).
 */
const WORLD_GAIN = 0.8;
const WORLD_IN_MS = 120;
const WORLD_OUT_MS = 380;
const STEP_MS = 1000 / 60;
const decks: (AudioPlayer | null)[] = [null, null];
let live = 0;
let worldSerial = 0;

/** Fades a deck while `mine()` holds, so an older fade never fights a newer one on the same deck. */
function fadeTo(player: AudioPlayer, to: number, ms: number, mine: () => boolean, then?: () => void) {
  fadeSteps(player.volume, to, ms).forEach((v, i) => setTimeout(() => {
    if (mine()) player.volume = Math.max(0, Math.min(1, v));
  }, i * STEP_MS));
  if (then) setTimeout(() => mine() && then(), ms + STEP_MS);
}

export function playWorld(file: number): void {
  if (!enabled || master === 0) return;
  try {
    quietWorld();
    live = 1 - live;
    const serial = (worldSerial += 1);
    const deck = decks[live] ?? createAudioPlayer(file);
    if (decks[live]) deck.replace(file);
    decks[live] = deck;
    deck.volume = 0;
    void deck.seekTo(0).then(() => {
      if (serial !== worldSerial) return;
      deck.play();
      fadeTo(deck, effectiveGain(WORLD_GAIN, master, ducked), WORLD_IN_MS, () => serial === worldSerial);
    }).catch(() => undefined);
  } catch {
    /* a missing sound never breaks the interface */
  }
}

/** The world's sound fades away: the home went out of sight, or another world came forward. */
export function quietWorld(): void {
  const deck = decks[live];
  if (!deck) return;
  const serial = worldSerial;
  // Once another world plays on this deck again, this fade and its pause are no longer its business.
  const mine = () => deck !== decks[live] || serial === worldSerial;
  fadeTo(deck, 0, WORLD_OUT_MS, mine, () => {
    try {
      deck.pause();
    } catch {
      /* already stopped */
    }
  });
}
