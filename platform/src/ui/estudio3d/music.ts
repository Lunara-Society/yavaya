import type { Stage } from './lens';

/**
 * The sound of a film, played by the telephone itself: nothing is downloaded,
 * and the tunes are ours, so whoever posts the video owes nobody anything.
 * With the member's own voice, the music goes down while they speak.
 */
export const TUNES = ['marimba', 'guitarra', 'noche', 'none'] as const;
export type Tune = (typeof TUNES)[number];
export const RATE = 48_000;

const note = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);
export type Hit = { at: number; midi: number; loud: number; long?: number };

/** A bar of wood over a tube: the note, and two overtones that die at once. */
export function marimba(ctx: BaseAudioContext, out: AudioNode, { at, midi, loud }: Hit, pan: number): void {
  const side = ctx.createStereoPanner();
  side.pan.value = pan;
  side.connect(out);
  const f = note(midi);
  const low = Math.max(0.35, 1.5 - (midi - 48) * 0.026);
  ([[1, 1, low], [3.93, 0.2, low * 0.24], [9.2, 0.07, low * 0.08]] as const).forEach(([times, part, long]) => {
    const [wave, gain] = [ctx.createOscillator(), ctx.createGain()];
    wave.frequency.value = f * times;
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(loud * part, at + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + long);
    wave.connect(gain).connect(side);
    wave.start(at);
    wave.stop(at + long + 0.02);
  });
}

/** A string that is plucked (Karplus and Strong): worked out once for each note. */
const strings = new Map<number, Float32Array<ArrayBuffer>>();
function string(midi: number): Float32Array<ArrayBuffer> {
  const known = strings.get(midi);
  if (known) return known;
  const period = RATE / note(midi);
  const size = Math.floor(period);
  const loop = new Float32Array(size + 1);
  let seed = midi * 7919 + 13;
  for (let i = 0; i < size; i += 1) { seed = (seed * 16807) % 2147483647; loop[i] = (seed / 2147483647) * 2 - 1; }
  // Plucked with the finger, not with a nail.
  for (let turn = 0; turn < 3; turn += 1) for (let i = 1; i < size; i += 1) loop[i] = (loop[i]! + loop[i - 1]!) / 2;
  const sound = new Float32Array(Math.floor(RATE * 2.2));
  const keep = 0.9962 - Math.max(0, midi - 60) * 0.00012;
  for (let i = 0, at = 0; i < sound.length; i += 1) {
    const next = (at + 1) % size;
    sound[i] = loop[at]!;
    loop[at] = (loop[at]! * 0.5 + loop[next]! * 0.5) * keep;
    at = next;
  }
  const most = sound.reduce((a, b) => Math.max(a, Math.abs(b)), 0) || 1;
  for (let i = 0; i < sound.length; i += 1) sound[i]! /= most;
  strings.set(midi, sound);
  return sound;
}
function pluck(ctx: BaseAudioContext, out: AudioNode, { at, midi, loud, long = 1.8 }: Hit, pan: number): void {
  const buffer = ctx.createBuffer(1, Math.floor(RATE * 2.2), RATE);
  buffer.copyToChannel(string(midi), 0);
  const [source, gain, side] = [ctx.createBufferSource(), ctx.createGain(), ctx.createStereoPanner()];
  source.buffer = buffer;
  // The string is a whole number of samples long, and a note is not: this puts it in tune.
  source.playbackRate.value = ((Math.floor(RATE / note(midi)) + 0.5) * note(midi)) / RATE;
  side.pan.value = pan;
  gain.gain.setValueAtTime(loud, at);
  gain.gain.setTargetAtTime(0, at + long, 0.12);
  source.connect(gain).connect(side).connect(out);
  source.start(at);
}
export function bass(ctx: BaseAudioContext, out: AudioNode, { at, midi, loud, long = 0.5 }: Hit): void {
  const [wave, over, gain, soft] = [ctx.createOscillator(), ctx.createOscillator(), ctx.createGain(), ctx.createBiquadFilter()];
  wave.frequency.value = note(midi);
  over.type = 'triangle';
  over.frequency.value = note(midi);
  soft.frequency.value = 420;
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(loud, at + 0.012);
  gain.gain.setTargetAtTime(0, at + long, 0.09);
  wave.connect(gain);
  over.connect(soft).connect(gain);
  gain.connect(out);
  [wave, over].forEach((one) => { one.start(at); one.stop(at + long + 0.7); });
}
function pad(ctx: BaseAudioContext, out: AudioNode, { at, midi, loud, long = 3 }: Hit): void {
  [-5, 4].forEach((cents, i) => {
    const [wave, gain, soft, side] = [ctx.createOscillator(), ctx.createGain(), ctx.createBiquadFilter(), ctx.createStereoPanner()];
    wave.type = 'triangle';
    wave.frequency.value = note(midi);
    wave.detune.value = cents;
    soft.frequency.value = 1100;
    side.pan.value = i ? 0.45 : -0.45;
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(loud, at + Math.min(0.9, long * 0.4));
    gain.gain.setTargetAtTime(0, at + long * 0.86, 0.4);
    wave.connect(soft).connect(gain).connect(side).connect(out);
    wave.start(at);
    wave.stop(at + long + 2);
  });
}
/** Something short made of noise: a shaker, a paper that lands, a box on a table. */
function noise(ctx: BaseAudioContext, out: AudioNode, at: number, loud: number, long: number, from: number, sharp: number, kind: BiquadFilterType = 'bandpass'): void {
  const size = Math.max(64, Math.floor(RATE * long * 4));
  const buffer = ctx.createBuffer(1, size, RATE);
  const data = buffer.getChannelData(0);
  let seed = Math.floor(at * 9973 + from) % 2147483646 + 1;
  for (let i = 0; i < size; i += 1) { seed = (seed * 16807) % 2147483647; data[i] = (seed / 2147483647) * 2 - 1; }
  const [source, gain, filter] = [ctx.createBufferSource(), ctx.createGain(), ctx.createBiquadFilter()];
  source.buffer = buffer;
  filter.type = kind;
  filter.frequency.value = from;
  filter.Q.value = sharp;
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(loud, at + Math.min(0.006, long * 0.2));
  gain.gain.exponentialRampToValueAtTime(0.0001, at + long * 3.4);
  source.connect(filter).connect(gain).connect(out);
  source.start(at);
}

function cue(ctx: BaseAudioContext, out: AudioNode, at: number, what: NonNullable<Stage['cues']>[number]['what'], i: number): void {
  if (what === 'paper') { noise(ctx, out, at, 0.2, 0.045, 1900, 0.6); noise(ctx, out, at + 0.012, 0.1, 0.07, 420, 0.8); }
  else if (what === 'metal') { marimba(ctx, out, { at, midi: 91 + (i % 5) * 2, loud: 0.035 }, ((i % 5) - 2) * 0.18); noise(ctx, out, at, 0.05, 0.02, 3200, 1.2); noise(ctx, out, at, 0.12, 0.05, 190, 0.8); }
  else if (what === 'board') { noise(ctx, out, at, 0.15, 0.07, 900, 0.5); noise(ctx, out, at + 0.02, 0.12, 0.06, 260, 0.8); }
  else {
    noise(ctx, out, at, 0.34, 0.06, 150, 0.7, 'lowpass');
    noise(ctx, out, at, 0.1, 0.03, 1100, 0.6);
    const [wave, gain] = [ctx.createOscillator(), ctx.createGain()];
    wave.frequency.setValueAtTime(110, at);
    wave.frequency.exponentialRampToValueAtTime(52, at + 0.09);
    gain.gain.setValueAtTime(0.42, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.2);
    wave.connect(gain).connect(out);
    wave.start(at);
    wave.stop(at + 0.22);
  }
}

/** The low note of a chord, where the small speaker of a telephone still has a voice. */
const root = (step: number): number => 48 + (step % 12) - (step % 12 >= 7 ? 12 : 0);

/** Chords, as the notes above C. */
const SONGS = {
  marimba: { pace: 106, chords: [[0, 4, 7], [7, 11, 14], [9, 12, 16], [5, 9, 12]] },
  guitarra: { pace: 84, chords: [[0, 4, 7], [9, 12, 16], [5, 9, 12], [7, 11, 14]] },
  noche: { pace: 72, chords: [[9, 12, 16], [5, 9, 12], [0, 4, 7], [7, 11, 14]] },
} as const;

function play(ctx: BaseAudioContext, out: AudioNode, tune: Exclude<Tune, 'none'>, seconds: number): void {
  const { pace, chords } = SONGS[tune];
  // The last bar is home, and it ends when the film does.
  const bars = Math.max(2, Math.round((seconds * pace) / 60 / 4));
  const beat = seconds / (bars * 4);
  for (let bar = 0; bar < bars; bar += 1) {
    const last = bar === bars - 1;
    const chord = last ? [0, 4, 7] : chords[bar % 4]!;
    const start = bar * 4 * beat;
    const human = (n: number) => Math.sin(n * 12.9898 + bar * 78.233) * 0.006 + 0.008;
    const at = (n: number) => Math.max(0, start + n * beat + human(n));
    if (tune === 'marimba') {
      bass(ctx, out, { at: at(0), midi: root(chord[0]!), loud: 0.15, long: beat * 0.9 });
      if (!last) bass(ctx, out, { at: at(2.5), midi: root(chord[2]!), loud: 0.1, long: beat * 0.6 });
      const line = last ? [[0, 0], [0.5, 1], [1, 2], [1.5, 3]] : [[0, 0], [0.75, 1], [1.5, 2], [2, 1], [2.75, 3], [3.5, bar % 2 ? 1 : 2]];
      line.forEach(([n, step], i) => marimba(ctx, out, { at: at(n!), midi: 72 + (step === 3 ? chord[0]! + 12 : chord[step!]!), loud: 0.17 - (i % 2) * 0.03 }, (i % 3) * 0.2 - 0.2));
      if (!last) [1, 3].forEach((n) => chord.slice(1).forEach((step) => marimba(ctx, out, { at: at(n), midi: 60 + step, loud: 0.07 }, 0.25)));
      if (!last) for (let n = 0; n < 8; n += 1) noise(ctx, out, at(n / 2), n % 2 ? 0.028 : 0.014, 0.022, 6800, 0.9);
    } else if (tune === 'guitarra') {
      const [low, ...rest] = [chord[0]!, chord[1]!, chord[2]!, chord[0]! + 12];
      pluck(ctx, out, { at: at(0), midi: root(low!), loud: 0.26, long: beat * 3 }, -0.1);
      (last ? [[0.5, 0], [1, 1], [1.5, 2]] : [[0.5, 0], [1, 1], [1.5, 2], [2, 1], [2.5, 0], [3, 2], [3.5, 1]]).forEach(([n, step], i) => pluck(ctx, out, { at: at(n!), midi: 60 + rest[step!]!, loud: 0.17 + (i % 3 === 1 ? 0.035 : 0) }, (i % 2) * 0.3 - 0.15));
      if (!last && bar % 2 === 1) marimba(ctx, out, { at: at(3), midi: 84 + chord[1]!, loud: 0.045 }, 0.35);
    } else {
      chord.forEach((step) => pad(ctx, out, { at: at(0), midi: 57 + step - (step > 7 ? 12 : 0), loud: 0.052, long: beat * 4 }));
      bass(ctx, out, { at: at(0), midi: root(chord[0]!), loud: 0.085, long: beat * 2.6 });
      (last ? [[0, 2], [1, 0]] : [[0, 0], [1.5, 2], [3, bar % 2 ? 1 : 2]]).forEach(([n, step], i) => marimba(ctx, out, { at: at(n!), midi: 69 + chord[step!]! - (chord[step!]! > 9 ? 12 : 0), loud: 0.12 }, i * 0.25 - 0.25));
    }
  }
}

/** Everything that is heard, from the first picture to the last. */
export async function mixSound({ tune, score, seconds, cues, voice, voiceAt = 0.35 }: { tune: Tune; /** A tune of somebody else's (ui/greeting/tune.ts), with or without one of ours under it. */ score?: (ctx: BaseAudioContext, out: AudioNode) => void; seconds: number; cues: NonNullable<Stage['cues']>; voice: AudioBuffer | null; voiceAt?: number }): Promise<AudioBuffer> {
  const ctx = new OfflineAudioContext(2, Math.round(seconds * RATE), RATE);
  const master = ctx.createGain();
  const limit = ctx.createDynamicsCompressor();
  Object.entries({ threshold: -9, knee: 6, ratio: 6, attack: 0.004, release: 0.16 }).forEach(([key, value]) => { limit[key as 'threshold'].value = value; });
  master.connect(limit).connect(ctx.destination);
  const band = ctx.createGain();
  // A little room around the instruments.
  const [room, wet] = [ctx.createConvolver(), ctx.createGain()];
  const echo = ctx.createBuffer(2, Math.round(RATE * 1.3), RATE);
  for (let c = 0; c < 2; c += 1) { const data = echo.getChannelData(c); let seed = 77 + c * 999; for (let i = 0; i < data.length; i += 1) { seed = (seed * 16807) % 2147483647; data[i] = ((seed / 2147483647) * 2 - 1) * (1 - i / data.length) ** 3.2; } }
  room.buffer = echo;
  wet.gain.value = 0.16;
  band.connect(master);
  band.connect(room).connect(wet).connect(master);
  if (tune !== 'none') play(ctx, band, tune, seconds);
  score?.(ctx, band);
  // The last note is not cut: it goes away.
  band.gain.setValueAtTime(1, 0);
  if (voice) {
    const until = Math.min(seconds, voiceAt + voice.duration);
    band.gain.setTargetAtTime(0.3, Math.max(0, voiceAt - 0.12), 0.09);
    band.gain.setTargetAtTime(1, until, 0.25);
    const [source, high, even, level] = [ctx.createBufferSource(), ctx.createBiquadFilter(), ctx.createDynamicsCompressor(), ctx.createGain()];
    source.buffer = voice;
    high.type = 'highpass';
    high.frequency.value = 90;
    Object.entries({ threshold: -24, knee: 12, ratio: 3.2, attack: 0.006, release: 0.2 }).forEach(([key, value]) => { even[key as 'threshold'].value = value; });
    level.gain.value = 0.92 / Math.max(0.05, loudest(voice));
    source.connect(high).connect(level).connect(even).connect(master);
    source.start(voiceAt);
  }
  const effects = ctx.createGain();
  effects.gain.value = voice ? 0.55 : 0.9;
  effects.connect(master);
  cues.forEach(({ at, what }, i) => cue(ctx, effects, at, what, i));
  master.gain.setValueAtTime(1, 0);
  master.gain.setValueAtTime(1, Math.max(0, seconds - 0.45));
  master.gain.linearRampToValueAtTime(0, seconds);
  const mixed = await ctx.startRendering();
  // As loud as what plays before and after it on a telephone. What would not fit in the file is bent, not cut.
  const k = Math.min(LOUD / Math.max(0.002, heard(mixed)), 8);
  for (let c = 0; c < mixed.numberOfChannels; c += 1) {
    const data = mixed.getChannelData(c);
    for (let i = 0; i < data.length; i += 1) {
      const [value, size] = [data[i]! * k, Math.abs(data[i]! * k)];
      data[i] = size <= KNEE ? value : Math.sign(value) * (KNEE + (MOST - KNEE) * Math.tanh((size - KNEE) / (MOST - KNEE)));
    }
  }
  return mixed;
}

/** How loud a film should be, as `heard` measures it: about -15 LUFS. */
const LOUD = 0.092;
const [KNEE, MOST] = [0.62, 0.89];
/** The strength of what a small speaker can play: everything above 150 Hz. */
function heard(buffer: AudioBuffer): number {
  const data = buffer.getChannelData(0);
  const keep = Math.exp((-2 * Math.PI * 150) / buffer.sampleRate);
  let [low, sum] = [0, 0];
  for (const value of data) { low = value + (low - value) * keep; sum += (value - low) ** 2; }
  return Math.sqrt(sum / data.length);
}

export function loudest(buffer: AudioBuffer): number {
  let most = 0;
  for (let c = 0; c < buffer.numberOfChannels; c += 1) for (const value of buffer.getChannelData(c)) most = Math.max(most, Math.abs(value));
  return most;
}

/** A recording without the silence before the first word and after the last one. */
export function trimmed(voice: AudioBuffer, most: number): AudioBuffer | null {
  const data = voice.getChannelData(0);
  const floor = Math.max(0.012, loudest(voice) * 0.06);
  let [from, to] = [0, data.length - 1];
  while (from < to && Math.abs(data[from]!) < floor) from += 1;
  while (to > from && Math.abs(data[to]!) < floor) to -= 1;
  const rate = voice.sampleRate;
  from = Math.max(0, from - Math.round(rate * 0.08));
  to = Math.min(data.length, to + Math.round(rate * 0.18), from + Math.round(rate * most));
  if (to - from < rate * 0.3) return null;
  const cut = new AudioBuffer({ length: to - from, sampleRate: rate, numberOfChannels: 1 });
  const own = data.slice(from, to);
  const fade = Math.round(rate * 0.03);
  for (let i = 0; i < fade; i += 1) { own[i]! *= i / fade; own[own.length - 1 - i]! *= i / fade; }
  cut.copyToChannel(own, 0);
  return cut;
}
