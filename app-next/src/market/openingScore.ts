// Panama Canal studio film, 24 fps. Match the sound of Roxi's fingertip
// touching the lens at 9.21 s, before the picture fades to black.
export type Beat = readonly [frame: number, impact: 'Light'];
export const openingBeats: readonly Beat[] = [[221, 'Light']];

// Advance from decoded media time only. A stall, lock, duplicated event or
// forward jump must never replay old impacts or release a backlog at once.
export function openingClock() {
  let cursor = 0;
  return (seconds: number): Beat | undefined => {
    if (!Number.isFinite(seconds) || seconds < 0) return;
    // Lead by 15 ms to absorb event delivery and motor startup latency.
    const frame = (seconds + .015) * 24;
    let beat: Beat | undefined;
    while (cursor < openingBeats.length && openingBeats[cursor][0] <= frame) {
      beat = openingBeats[cursor++];
    }
    if (beat && frame - beat[0] < 2.5) return beat;
  };
}

// Fill tall phones by trimming only the sides. Keep the entire image on
// tablets, landscape windows and exceptionally narrow split screens.
export function openingFit(width: number, height: number) {
  const ratio = width / height;
  return ratio >= .40 && ratio <= 9/16 ? 'cover' : 'contain';
}

// Cue 1 primes the local film. Cue 2 dissolves the shutter once the master
// is black. The original soundtrack continues to playToEnd at 10 s.
export function studioCue(seconds:number) {
  if (!Number.isFinite(seconds) || seconds<7) return 0;
  return seconds<230/24 ? 1 : 2;
}
