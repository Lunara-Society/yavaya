import { GREETING, type Occasion } from '@/config/greeting';
import { bass, marimba, mixSound } from '@/ui/estudio3d/music';

/**
 * What is heard. For a birthday, the tune that everybody sings that day, on marimba: it was published in 1893, and whoever
 * wrote it died in 1916, so it belongs to all of us; its words, which are of others, are not here. For the rest, a marimba of
 * ours; and for the new year, the bell of the church.
 */
const [START, BEAT] = [0.7, 0.5];
/** Each phrase lasts six beats: the notes, as degrees over middle C, and how long. */
const PHRASES: ReadonlyArray<ReadonlyArray<readonly [midi: number, beats: number]>> = [
  [[60, 0.75], [60, 0.25], [62, 1], [60, 1], [65, 1], [64, 2]],
  [[60, 0.75], [60, 0.25], [62, 1], [60, 1], [67, 1], [65, 2]],
  [[60, 0.75], [60, 0.25], [72, 1], [69, 1], [65, 1], [64, 1], [62, 1]],
  [[70, 0.75], [70, 0.25], [69, 1], [65, 1], [67, 1], [65, 2]],
];
type Chord = { root: number; tones: readonly number[] };
const [F, C7, BB]: [Chord, Chord, Chord] = [{ root: 53, tones: [5, 9, 0] }, { root: 48, tones: [0, 4, 7, 10] }, { root: 46, tones: [10, 2, 5] }];
/** What goes under each beat of a phrase, after its first one, which leads into it. */
const UNDER: ReadonlyArray<readonly Chord[]> = [[F, F, F, F, C7, C7], [C7, C7, C7, C7, F, F], [F, F, F, F, BB, BB], [BB, F, F, C7, F, F]];
/** "Te deseamos, MARÍA": the last two notes of the third phrase. */
export const NAME_AT: Readonly<Record<Occasion, number>> = { birthday: START + (12 + 3.7) * BEAT, congrats: 7.2, newyear: 7.2 };

/** The note of the chord that goes best under this one: marimbas are played in pairs. */
function below(midi: number, { tones }: Chord): number {
  for (let low = midi - 3; low > midi - 13; low -= 1) if (tones.includes(((low % 12) + 12) % 12)) return low;
  return midi - 12;
}

function birthday(ctx: BaseAudioContext, out: AudioNode, seconds: number): void {
  const [once, half] = [4 * 6 * BEAT, 2 * 6 * BEAT];
  // With a long greeting of their own, its second half is played again.
  const order = seconds > START + once + half + 1.4 ? [0, 1, 2, 3, 2, 3] : [0, 1, 2, 3];
  const human = (n: number) => Math.sin(n * 12.9898) * 0.006;
  let hits = 0;
  const hit = (at: number, midi: number, loud: number, pan: number) => { hits += 1; marimba(ctx, out, { at: Math.max(0, at + human(hits)), midi, loud: loud * (0.94 + 0.06 * Math.sin(hits * 7.7)) }, pan); };
  order.forEach((which, turn) => {
    const from = START + turn * 6 * BEAT;
    const under = UNDER[which]!;
    let beat = 0;
    PHRASES[which]!.forEach(([midi, long]) => {
      const at = from + beat * BEAT;
      const chord = under[Math.min(5, Math.floor(beat + 0.01))]!;
      const [high, low] = [midi + 12, below(midi + 12, chord)];
      if (long < 2) { hit(at, high, 0.2, -0.12); hit(at + 0.006, low, 0.11, 0.16); } else {
        // Wood does not hold a note: it is rolled, one mallet after the other.
        for (let n = 0; n * 0.078 < long * BEAT - 0.08; n += 1) hit(at + n * 0.078, n % 2 ? low : high, (n ? 0.115 : 0.19) * (1 - (n * 0.078) / (long * BEAT) * 0.45), n % 2 ? 0.16 : -0.12);
      }
      beat += long;
    });
    // One, two, three: the low string and two chords.
    under.forEach((chord, b) => {
      const at = from + b * BEAT;
      const third = (b + 2) % 3;
      if (third === 0) bass(ctx, out, { at, midi: chord.root + (chord.root < 48 ? 12 : 0), loud: 0.17, long: BEAT * 0.95 });
      else chord.tones.slice(0, 3).forEach((tone) => hit(at, 60 + ((tone - 60) % 12 + 12) % 12, 0.045, 0.3));
    });
  });
  // Home, going up.
  const end = START + order.length * 6 * BEAT;
  bass(ctx, out, { at: end, midi: 53, loud: 0.18, long: 1.6 });
  [65, 69, 72, 77, 81, 84, 89].forEach((midi, i) => hit(end + i * 0.11, midi, 0.15, i * 0.1 - 0.3));
  [77, 81, 84].forEach((midi) => hit(end + 0.95, midi, 0.13, 0));
}

/** A bell of bronze: its notes are not those of a string, and the low one stays longest. */
function bell(ctx: BaseAudioContext, out: AudioNode, at: number, loud: number): void {
  ([[0.5, 0.5, 5.5], [1, 0.7, 4], [1.19, 0.5, 3], [1.5, 0.3, 2.4], [2, 0.42, 2], [2.66, 0.2, 1.3], [4.1, 0.1, 0.7]] as const).forEach(([times, part, long]) => {
    const [wave, gain] = [ctx.createOscillator(), ctx.createGain()];
    wave.frequency.value = 392 * times;
    gain.gain.setValueAtTime(0, at); gain.gain.linearRampToValueAtTime(loud * part, at + 0.006); gain.gain.exponentialRampToValueAtTime(0.0001, at + long);
    wave.connect(gain).connect(out); wave.start(at); wave.stop(at + long + 0.05);
  });
}

/** How long it lasts: as long as their voice needs, and not less than the tune. */
export const lengthFor = (voice: AudioBuffer | null): number => Math.min(GREETING.longest, Math.max(GREETING.seconds, voice ? GREETING.voiceAt + voice.duration + 2.6 : 0));

export function soundOf(occasion: Occasion, voice: AudioBuffer | null): Promise<AudioBuffer> {
  const seconds = lengthFor(voice);
  const score = occasion === 'birthday' ? (ctx: BaseAudioContext, out: AudioNode) => birthday(ctx, out, seconds)
    : occasion === 'newyear' ? (ctx: BaseAudioContext, out: AudioNode) => [0.15, 2.4, 4.65].forEach((at, i) => bell(ctx, out, at, 0.12 - i * 0.02)) : undefined;
  return mixSound({ tune: occasion === 'birthday' ? 'none' : 'marimba', ...(score ? { score } : {}), seconds, cues: [], voice, voiceAt: GREETING.voiceAt });
}
