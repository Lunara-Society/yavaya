/** Voice only changes the performance. It never replaces the stage or its selected district. */
export type Entrance = 'guardian' | 'obsidiana' | 'opening';
export type Arrival = 'pending' | Entrance | 'open';
export type Mode = 'starting' | 'live' | 'idle' | 'unsupported';

// Shared by cold starts and a new start after Android cached an explicit Back exit.
export function entrance(reduced:boolean, reader:boolean, quality:string|null, withinWindow=false):Arrival {
  return reduced || reader || quality==='direct' || withinWindow ? 'open' : 'opening';
}

// An automatic launch has one film. Both other films are deliberate replays.
// A late player event can only dismiss its own film.
export function advanceArrival(current: Arrival, completed: Entrance): Arrival {
  return current === completed ? 'open' : current;
}

export function homeLayout(arrival: Arrival) {
  const covered = arrival === 'pending' || arrival === 'opening';
  const replaying = arrival === 'obsidiana' || arrival === 'guardian';
  // Measure the same header, search and action row under the cover as on the first live frame.
  return {covered, replaying, live: arrival === 'open'};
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
