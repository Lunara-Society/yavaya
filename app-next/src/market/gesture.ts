/**
 * Seconds in presentation.mp4 at 60 fps. Every start is a keyframe.
 * ready/receive share the neutral pose. exchange/hold/lower share the open palm.
 */
export const segments = {
  receive: [0, 2.1],
  exchange: [2.1, 4],
  hold: [4, 7.2],
  lower: [7.2, 8.6],
  ready: [8.6, 12],
} as const;
export type Pose = keyof typeof segments;
export type Selection = number | null;

/** A tap can redirect light in flight, but never restarts a moving elbow. */
export function retarget(pose: Pose, selected: Selection): Pose {
  if (pose === 'ready' && selected !== null) return 'receive';
  if (pose === 'hold') return selected === null ? 'lower' : 'exchange';
  return pose;
}

/** Always consult the latest intent, even if it changed twice during a reach. */
export function after(pose: Pose, selected: Selection): Pose {
  const raised = pose === 'receive' || pose === 'exchange' || pose === 'hold';
  if (raised) return selected === null ? 'lower' : 'hold';
  return selected === null ? 'ready' : 'receive';
}

export function atSeam(pose: Pose, seconds: number) {
  const [start, end] = segments[pose];
  // 50 ms guard before the first frame of the next take. Ignore stale pre-seek events.
  return seconds >= start && seconds >= end - .05 && seconds < end + .35;
}

/** Palm centre projected in 1080 x 1920 plate coordinates. */
export function anchor(track: readonly (readonly number[])[], time: number) {
  const frame = Math.min(track.length - 1, Math.max(0, Math.round(time * 60)));
  const [x, y] = track[frame];
  return { x: x / 1080, y: (y - 22) / 1920 };
}

export function arrivalMs(pose: Pose, seconds: number) {
  if (pose === 'receive') return Math.max(335, Math.round((.95 - seconds) * 1000));
  if (pose === 'exchange') return Math.max(335, Math.round((2.775 - seconds) * 1000));
  return 445;
}
