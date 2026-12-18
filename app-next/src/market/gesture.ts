/** Frame numbers in the 60 fps performance. Ten extra frames at each exit absorb decoder jitter. */
export type Take = { start: number; end: number; contact: number };
export const fps = 60;
export const takes = {
  receive: [
    { start: 0, end: 110, contact: 52 }, { start: 120, end: 240, contact: 178 },
    { start: 250, end: 351, contact: 297 }, { start: 361, end: 477, contact: 416 },
    { start: 487, end: 598, contact: 540 }, { start: 608, end: 716, contact: 657 },
  ],
  exchange: [
    { start: 726, end: 809, contact: 761 }, { start: 819, end: 915, contact: 861 },
    { start: 925, end: 1001, contact: 956 }, { start: 1011, end: 1102, contact: 1050 },
    { start: 1112, end: 1200, contact: 1150 }, { start: 1210, end: 1292, contact: 1244 },
  ],
  hold: [
    { start: 1302, end: 1510, contact: 1302 }, { start: 1520, end: 1770, contact: 1520 },
    { start: 1780, end: 1961, contact: 1780 },
  ],
  lower: [{ start: 1971, end: 2042, contact: 1971 }],
  ready: [{ start: 2052, end: 2285, contact: 2052 }, { start: 2295, end: 2503, contact: 2295 }],
  catchUp: [{ start: 2513, end: 2584, contact: 2574 }],
  listen: [
    { start: 2594, end: 2794, contact: 2594 }, { start: 2804, end: 3026, contact: 2804 },
    { start: 3036, end: 3204, contact: 3036 },
  ],
  ack: [{ start: 3214, end: 3302, contact: 3214 }, { start: 3312, end: 3410, contact: 3312 }],
} as const;
export type Pose = keyof typeof takes;
export type Selection = number | null;

// Brisk, contemplative, or energetic. The first three are Mercadito, Santuario, Movilidad.
export const families = [0, 1, 2, 0, 1, 2, 0, 0, 1, 1, 0, 1, 0, 1, 2, 0] as const;

/** Each stage remembers the last performance per district, even when returning from the film. */
export function createDirector() {
  const previous = new Map<string, number>();
  return (pose: Pose, id: Selection): Take => {
    const choices = takes[pose];
    const reaction = pose === 'receive' || pose === 'exchange';
    const key = reaction ? pose + id : pose;
    const first = reaction ? families[id ?? 0] ?? 0 : 0;
    const stride = reaction ? 3 : 1;
    const last = previous.get(key);
    const index = last === undefined ? first : (last + stride) % choices.length;
    previous.set(key, index);
    return choices[index];
  };
}

/** Redirect a reach already in flight. Re-engage a descending hand from its current height. */
export function retarget(pose: Pose, selected: Selection, frame = -1): Pose {
  if (resting(pose) && selected !== null) return 'receive';
  // During her second hold her eyes are already following her palm. Redirect
  // the incoming object in place to avoid cutting a turned head back to centre.
  const glance = takes.hold[1].start;
  if (pose === 'hold' && selected !== null && frame >= glance + 48 && frame <= glance + 157) return 'hold';
  if (pose === 'hold') return selected === null ? 'lower' : 'exchange';
  if (pose === 'lower' && selected !== null) return 'catchUp';
  return pose;
}

export function after(pose: Pose, selected: Selection): Pose {
  if (resting(pose) || pose === 'lower') return selected === null ? 'ready' : 'receive';
  return selected === null ? 'lower' : 'hold';
}

export function catchFrame(lastFrame: number) {
  const down = takes.lower[0], up = takes.catchUp[0];
  return up.start + Math.max(0, Math.min(down.end - down.start - 1, down.end - 1 - lastFrame));
}

export function withinTake(take: Take, frame: number) {
  return frame >= take.start && frame < take.end + 10;
}

export function arrivalMs(take: Take, frame: number) {
  return Math.max(305, Math.round((take.contact - frame) * 1000 / fps));
}

/** The tracked point sits one miniature radius above the actual articulated palm. */
export function anchor(track: readonly (readonly number[])[], frame: number) {
  const [x, y] = track[Math.min(track.length - 1, Math.max(0, Math.round(frame)))];
  return { x: x / 1080, y: y / 1920 };
}

export function resting(pose: Pose) {
  return pose === 'ready' || pose === 'listen' || pose === 'ack';
}

/** Finish an in-flight reach before releasing, then choose an attentive take on a natural seam. */
export function attention(pose: Pose, talking: boolean, acknowledge: boolean): Pose {
  return talking && pose === 'ready' ? (acknowledge ? 'ack' : 'listen') : pose;
}

/** Seek inside the requested frame. Android truncates to milliseconds and can otherwise
 * land just before a sync sample, forcing the previous section to decode first. */
export function seekTime(frame: number) {
  return frame === 0 ? 0 : (frame + .18) / fps;
}

/** Let her existing motion lead the highlights on longer reaches. Preserve the
 * tracked contact frame, including on a late decoder start or rapid retarget. */
export function anticipationMs(ms: number) {
  return Math.min(72, Math.max(0, Math.round((ms - 368) * .158)));
}
