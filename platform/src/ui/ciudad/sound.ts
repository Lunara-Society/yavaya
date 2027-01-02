import { ears, type Heard } from './ears';
import { hourIn, tolls } from './hour';

/**
 * The sound of the city at its real hour (docs/LOOK.md, "Sound"): crickets at night and the birds of here by day, the lake, a marimba in
 * the park now and then, a carriage that goes by, and the bell of the cathedral, that gives the hour (hour.ts). And what is touched answers: a note of the marimba where the city is touched, higher to
 * the right, and a door that opens.
 *
 * It is made here, note by note, by the telephone itself: there is nothing to download, and no recording of anybody. When it begins
 * and when it does not is said in listening.ts.
 */
type Out = AudioNode;
/** The notes of the marimba: a scale in which any of them goes with any other, from the re under the middle do. */
const SCALE = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3, 2, 9 / 4, 5 / 2, 3, 10 / 3, 4] as const;
const ROOT = 146.83 * 2;
/** What sounds in a bell, for each time that it is struck: how high, how loud, and for how many seconds. */
const BELL = [[0.5, 0.6, 7], [1, 1, 5], [1.19, 0.7, 4], [1.5, 0.35, 3.2], [2, 0.8, 2.6], [2.52, 0.3, 1.8], [3.01, 0.25, 1.3], [4.1, 0.16, 0.8]] as const;

/**
 * The birds that are heard in Granada, each in a few strokes: when it begins, how long it lasts, from how high to how high, and how loud.
 * The güis, that says its own name; the zanate, that goes up; the dove of noon; a robin; and the small ones that nobody sees.
 */
const BIRDS: readonly (readonly (readonly [number, number, number, number, number])[])[] = [
  [[0, 0.13, 2300, 3150, 1], [0.17, 0.08, 2050, 2500, 0.8], [0.29, 0.24, 3350, 2150, 1]],
  [[0, 0.42, 1350, 4300, 0.6], [0.5, 0.05, 2600, 1500, 0.5], [0.59, 0.05, 2600, 1500, 0.5]],
  [[0, 0.2, 430, 470, 1.5], [0.34, 0.16, 450, 480, 1.3], [0.62, 0.5, 500, 420, 1.6]],
  [[0, 0.16, 3100, 2700, 0.8], [0.2, 0.16, 2500, 2950, 0.8], [0.42, 0.2, 3000, 2400, 0.8], [0.7, 0.3, 2600, 2900, 0.7]],
  [[0, 0.045, 5300, 4300, 0.5], [0.09, 0.045, 5300, 4300, 0.5], [0.18, 0.045, 5200, 4200, 0.5], [0.27, 0.045, 5100, 4100, 0.5], [0.36, 0.045, 5000, 4000, 0.4]],
];

export class Sound {
  private readonly out: GainNode;
  private readonly night: GainNode;
  private readonly room: ConvolverNode;
  private readonly bugs: GainNode;
  private readonly birds: GainNode;
  private next = { phrase: 3, carriage: 9, bird: 0.4 };
  /** Until when the bell already has its strokes, by the clock on the wall. */
  private rung = 0;

  constructor(readonly at: BaseAudioContext, private readonly chance: () => number = Math.random) {
    const flat = at.createDynamicsCompressor();
    flat.threshold.value = -16; flat.ratio.value = 4;
    flat.connect(at.destination);
    this.out = this.gain(0.9, flat);
    this.night = this.gain(0, this.out);
    this.room = at.createConvolver();
    this.room.buffer = this.paper(2.2, (t, side) => (this.chance() * 2 - 1) * Math.exp(-t * 3.1) * (t < 0.012 + side * 0.006 ? t * 60 : 1), 2);
    this.room.connect(this.gain(0.34, this.out));
    this.bugs = this.gain(0, this.night); this.birds = this.gain(0, this.night); this.birds.connect(this.room);
    this.crickets(); this.lake(); this.turn(0.01);
  }

  private gain(value: number, to: Out): GainNode { const one = this.at.createGain(); one.gain.value = value; one.connect(to); return one; }
  /** Who sings at this hour: from before the sun comes up the birds, and from when it goes down the crickets. Returns how much of it is day. */
  private turn(slowly: number): number {
    const hour = hourIn(Date.now());
    const day = Math.min(1, Math.max(0, Math.min(hour - 5, 18.3 - hour)));
    this.bugs.gain.setTargetAtTime(1 - day * 0.96, this.at.currentTime, slowly); this.birds.gain.setTargetAtTime(day, this.at.currentTime, slowly);
    return day;
  }

  /** One of them, near or far, at one side or the other. */
  private bird(when: number): void {
    const [loud, own] = [0.016 + this.chance() * 0.03, 0.94 + this.chance() * 0.12];
    const to = this.aside(this.chance() * 1.7 - 0.85, this.birds);
    for (const [after, lasts, from, until, much] of BIRDS[Math.floor(this.chance() * BIRDS.length)]!) {
      const [tone, over, fall, t] = [this.at.createOscillator(), this.at.createOscillator(), this.at.createGain(), when + after];
      for (const [one, times] of [[tone, 1], [over, 2.01]] as const) { one.frequency.setValueAtTime(from * own * times, t); one.frequency.exponentialRampToValueAtTime(until * own * times, t + lasts); one.start(t); one.stop(t + lasts + 0.05); }
      fall.gain.setValueAtTime(0, t); fall.gain.linearRampToValueAtTime(loud * much, t + lasts * 0.25); fall.gain.linearRampToValueAtTime(0, t + lasts);
      tone.connect(fall); over.connect(this.gain(0.16, fall)); fall.connect(to);
    }
  }

  /** So many seconds of sound, written by hand: `how` says each of its points. */
  private paper(seconds: number, how: (t: number, side: number) => number, sides = 1): AudioBuffer {
    const rate = this.at.sampleRate;
    const one = this.at.createBuffer(sides, Math.round(seconds * rate), rate);
    for (let side = 0; side < sides; side += 1) { const to = one.getChannelData(side); for (let i = 0; i < to.length; i += 1) to[i] = how(i / rate, side); }
    return one;
  }
  private loop(what: AudioBuffer, to: Out): void { const one = this.at.createBufferSource(); one.buffer = what; one.loop = true; one.connect(to); one.start(); }
  private aside(pan: number, to: Out): Out { if (!this.at.createStereoPanner) return to; const one = this.at.createStereoPanner(); one.pan.value = pan; one.connect(to); return one; }

  /** Several, each with its own voice and its own patience: three or four strokes, and a silence. */
  private crickets(): void {
    for (const [high, every, pan, loud] of [[4350, 0.62, -0.6, 0.026], [4820, 0.47, 0.5, 0.017], [3980, 0.9, 0.1, 0.014], [5230, 1.3, -0.15, 0.008]] as const) {
      const strokes = 3 + Math.round(this.chance());
      const song = this.paper(every * 4, (t) => { const now = t % every; const stroke = Math.floor(now / 0.032); if (stroke >= strokes || Math.floor(t / every) === 3) return 0; const k = (now % 0.032) / 0.018; return k > 1 ? 0 : Math.sin(Math.PI * k) ** 2 * Math.sin(2 * Math.PI * high * t); });
      this.loop(song, this.aside(pan, this.gain(loud, this.bugs)));
    }
  }

  /** The water on the shore, far away: it comes and goes. Its end is joined to its beginning, so that the turn is not heard. */
  private lake(): void {
    const [long, seam] = [14, 2];
    let low = 0;
    const raw = this.paper(long + seam, () => { low = (low + (this.chance() * 2 - 1) * 0.02) / 1.02; return low * 3.4; }).getChannelData(0);
    const rate = this.at.sampleRate;
    const joined = this.paper(long, (t) => { const i = Math.round(t * rate); const k = Math.min(1, t / seam); return (raw[i]! * Math.sqrt(k) + (k < 1 ? raw[i + long * rate]! * Math.sqrt(1 - k) : 0)) * (0.55 + 0.45 * Math.sin((t / long) * 2 * Math.PI * 2) ** 2); });
    const [soft, thin] = [this.at.createBiquadFilter(), this.at.createBiquadFilter()];
    // What is under it is only a hum that a telephone cannot make, and a headphone makes too much of.
    soft.type = 'lowpass'; soft.frequency.value = 760; thin.type = 'highpass'; thin.frequency.value = 210;
    soft.connect(thin); thin.connect(this.gain(0.14, this.night));
    this.loop(joined, soft);
  }

  /** A bar of the marimba: wood, and the air of the box under it. */
  note(step: number, when: number, loud: number, pan = 0, far = false, to: Out = this.out): void {
    const high = ROOT * SCALE[Math.max(0, Math.min(SCALE.length - 1, Math.round(step)))]!;
    const one = this.at.createGain();
    one.connect(this.aside(pan, far ? this.room : to)); if (!far) one.connect(this.room);
    for (const [times, much, lasts] of [[1, 1, 0.9], [3.96, 0.26, 0.2], [9.5, 0.09, 0.06]] as const) {
      const [tone, fall] = [this.at.createOscillator(), this.at.createGain()];
      tone.frequency.value = high * times;
      fall.gain.setValueAtTime(0, when); fall.gain.linearRampToValueAtTime(loud * much, when + 0.003); fall.gain.exponentialRampToValueAtTime(0.0001, when + lasts * (440 / high) ** 0.4);
      tone.connect(fall); fall.connect(one); tone.start(when); tone.stop(when + lasts * 1.6);
    }
  }

  bell(when: number, loud: number, to: Out = this.room, high = 1): void {
    for (const [times, much, lasts] of BELL) {
      const [tone, fall] = [this.at.createOscillator(), this.at.createGain()];
      tone.frequency.value = 196 * times * high;
      fall.gain.setValueAtTime(0, when); fall.gain.linearRampToValueAtTime(loud * much, when + 0.008); fall.gain.exponentialRampToValueAtTime(0.0001, when + lasts);
      tone.connect(fall); fall.connect(to); tone.start(when); tone.stop(when + lasts);
    }
  }

  /** Air that goes by: from so low to so high. */
  private air(when: number, lasts: number, from: number, to: number, loud: number): void {
    const [one, band, much] = [this.at.createBufferSource(), this.at.createBiquadFilter(), this.at.createGain()];
    one.buffer = this.paper(lasts, () => this.chance() * 2 - 1);
    band.type = 'bandpass'; band.Q.value = 0.9; band.frequency.setValueAtTime(from, when); band.frequency.exponentialRampToValueAtTime(to, when + lasts * 0.7);
    much.gain.setValueAtTime(0.0001, when); much.gain.exponentialRampToValueAtTime(loud, when + lasts * 0.35); much.gain.exponentialRampToValueAtTime(0.0001, when + lasts);
    one.connect(band); band.connect(much); much.connect(this.out); much.connect(this.room); one.start(when);
  }

  /** A few notes that nobody has written: in six by eight, as what is danced here. */
  private phrase(when: number): void {
    const beat = 0.19;
    let step = 2 + Math.floor(this.chance() * 4);
    for (let i = 0, t = 0; i < 5 + Math.floor(this.chance() * 5); i += 1) {
      this.note(step, when + t, 0.3 + this.chance() * 0.16, 0.25, true);
      if (i % 3 === 0) this.note(Math.max(0, step - 2), when + t, 0.2, 0.25, true);
      t += beat * (this.chance() < 0.32 ? 2 : 1);
      step = Math.max(0, Math.min(9, step + [-2, -1, -1, 1, 1, 2][Math.floor(this.chance() * 6)]!));
    }
  }

  /** The hooves of a carriage on the street, from one side to the other. */
  private carriage(when: number): void {
    const way = this.chance() < 0.5 ? 1 : -1;
    for (let i = 0; i < 18; i += 1) {
      const t = when + Math.floor(i / 2) * 0.46 + (i % 2) * 0.17;
      const [tone, fall] = [this.at.createOscillator(), this.at.createGain()];
      tone.frequency.setValueAtTime(1080 - (i % 2) * 190, t); tone.frequency.exponentialRampToValueAtTime(560, t + 0.04);
      fall.gain.setValueAtTime(0, t); fall.gain.linearRampToValueAtTime(1.1 * Math.sin((Math.PI * (i + 1)) / 19), t + 0.002); fall.gain.exponentialRampToValueAtTime(0.0001, t + 0.055);
      tone.connect(fall); fall.connect(this.aside(way * (i / 9 - 1) * 0.8, this.room)); tone.start(t); tone.stop(t + 0.08);
    }
  }

  /** What is heard by itself in the next so many seconds. */
  ahead(seconds: number): void {
    const now = this.at.currentTime;
    const until = now + seconds;
    const day = this.turn(3);
    // More of them early, when they all sing at once.
    if (this.next.bird < until && day > 0.05) { this.bird(Math.max(now, this.next.bird)); const early = hourIn(Date.now()) < 7.5; this.next.bird = Math.max(now, this.next.bird) + (early ? 0.5 + this.chance() * 1.1 : 1.6 + this.chance() * 4.5); }
    if (this.next.phrase < until) { this.phrase(Math.max(now, this.next.phrase)); this.next.phrase = until + 5 + this.chance() * 7; }
    if (this.next.carriage < until) { this.carriage(Math.max(now, this.next.carriage)); this.next.carriage = until + 22 + this.chance() * 26; }
    const wall = Date.now();
    for (const { at, deep } of tolls(Math.max(this.rung, wall), wall + seconds * 1000)) this.bell(now + (at - wall) / 1000, deep ? 0.3 : 0.15, this.room, deep ? 1 : 2);
    this.rung = wall + seconds * 1000;
  }

  /** The city comes near, or goes away. */
  near(seen: boolean): void { this.night.gain.setTargetAtTime(seen ? 1 : 0, this.at.currentTime, seen ? 0.7 : 0.28); }

  hear(what: Heard, across = 0.5): void {
    const now = this.at.currentTime + 0.01;
    const step = Math.round(across * 9);
    if (what === 'wakes') { this.bell(now, 0.4); this.air(now, 3.2, 240, 1900, 0.09); }
    if (what === 'touch') { this.note(step, now, 0.26, across * 1.2 - 0.6); this.note(Math.min(10, step + 2), now + 0.1, 0.13, across * 1.2 - 0.6); this.air(now, 1.3, 300, 1500, 0.035); }
    if (what === 'place') [0, 2, 4].forEach((up, i) => this.note(Math.min(10, (step % 6) + up), now + i * 0.085, 0.24, across * 1.2 - 0.6));
    if (what === 'door') {
      this.air(now, 1.25, 180, 2400, 0.1);
      // The two hands of whoever plays, one after the other and faster than the eye.
      for (let i = 0; i < 12; i += 1) this.note([0, 3, 2, 5, 4, 7][Math.floor(i / 2)]! + (i % 2) * 2, now + 0.12 + i * 0.055, 0.06 + i * 0.008, i % 2 ? 0.3 : -0.3);
      this.bell(now + 0.95, 0.16);
    }
  }
}

let here: { sound: Sound; clock: number; hidden: () => void; at: AudioContext } | null = null;

/** `at` is made in the click itself (listening.ts): some telephones only let sound begin in that same instant. */
export function listen(at: AudioContext): void {
  hush();
  const sound = new Sound(at);
  const hidden = () => void (document.hidden ? at.suspend() : at.resume());
  document.addEventListener('visibilitychange', hidden);
  here = { sound, at, hidden, clock: window.setInterval(() => { if (at.state === 'running' && ears.seen) sound.ahead(1.2); }, 1000) };
  void at.resume();
  // The night of the city is heard where the city is seen; on any other page, only what is touched there.
  sound.near(Boolean(ears.seen)); sound.hear('place', 0.3);
  ears.hear = (what, across) => { if (at.state === 'running') sound.hear(what, across); };
  ears.near = (seen) => sound.near(seen);
}
export function hush(): void {
  if (!here) return;
  const { at, clock, hidden } = here;
  here = null;
  window.clearInterval(clock); document.removeEventListener('visibilitychange', hidden);
  ears.hear = undefined; ears.near = undefined;
  void at.close();
}
