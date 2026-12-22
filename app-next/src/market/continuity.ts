/** Voice only changes the performance. It never replaces the stage or its selected district. */
export type Entrance = 'guardian' | 'obsidiana' | 'opening';
export type Arrival = 'pending' | Entrance | 'blackout' | 'open';
export type Mode = 'starting' | 'live' | 'idle' | 'unsupported';

// The whole opening, 23 seconds, plays the first time the app is opened each day (owner, 21 Dec 2026). Later the
// same day somebody is coming back to do something, and the stage is simply there. Both films stay in Options.
export function entrance(reduced:boolean, reader:boolean, quality:string|null, seenToday=false):Arrival {
  return reduced || reader || quality==='direct' || seenToday ? 'open' : 'opening';
}

// Each callback owns exactly one transition. A late callback cannot advance the next film.
export function advanceArrival(current: Arrival, completed: 'opening' | 'blackout'): Arrival {
  if (current !== completed) return current;
  return completed === 'opening' ? 'blackout' : 'obsidiana';
}

// Only visible time counts toward the silent pause between films.
export function blackInterval(startHold: (ms: number) => () => void) {
  let remaining = 1500;
  let start = 0;
  let stop: (() => void) | undefined;
  const pause = () => {
    if (!stop) return;
    stop();
    stop = undefined;
    remaining = Math.max(0, remaining - (performance.now() - start));
  };
  const resume = () => {
    if (stop) return;
    start = performance.now();
    stop = startHold(remaining);
  };
  return {pause, resume};
}

export function scene(phase: Mode, selected: number | null) {
  const calling = phase === 'live' || phase === 'starting';
  return {
    calling, hand: calling ? null : selected,
    action: calling ? 'end' : selected === null ? 'choose' : selected === 0 ? 'products' : 'preview',
  } as const;
}

/** Reserve a single rectangle for the entrance, hands, voice and the fallback image.
 * The bottom of the boots is at y=.944. Only trim the unlit margin and reflection. */
export function framing(width: number, height: number) {
  const plate = Math.min(width, height * 9 / 16 / 1.065);
  const h = plate * 16 / 9;
  return {plate, height: h, left: (width - plate) / 2, top: (height - h) / 2};
}

export const scaleOf = (id: number) => [ .321, .329, .324 ][id] ?? .316;

/** Each district's path, glow, twist and settling beat are deterministic across sessions. */
export function signature(id: number) {
  return {
    arc: [.143, .062, -.137][id] ?? (id % 2 ? -1 : 1) * (.062 + .0081 * id),
    rise: [.5, .67, .42][id] ?? .39 + (id * 7 % 13) * .022,
    turn: [11, -4, -16][id] ?? (id % 2 ? -1 : 1) * (5 + id * .56),
    settle: [141, 205, 109][id] ?? 120 + (id * 47) % 85,
  };
}
