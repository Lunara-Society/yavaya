// Frames in the 24 fps "Yavaya ha despertado" master. The third value
// is a short, non-repeating Android motor burst for the largest impacts.
type Impact = 'Light' | 'Medium' | 'Heavy' | 'Rigid';
export type Beat = readonly [frame: number, impact: Impact, burstMs?: number];
export const openingBeats: readonly Beat[] = [
  // A low rumble gathers under the undisturbed floor.
  [6, 'Light'], [19, 'Light'], [28, 'Light'],
  // The fissure runs towards the viewer. Shorter gaps as the slabs lift.
  [36, 'Medium'], [43, 'Light'], [49, 'Medium'], [55, 'Medium'],
  [60, 'Heavy', 38], [64, 'Heavy', 48],
  // Breakthrough, airborne rubble, then weight on the boots.
  [69, 'Heavy', 96], [74, 'Heavy', 54], [79, 'Medium'], [84, 'Light'],
  [91, 'Heavy', 116], [96, 'Heavy', 56], [101, 'Medium'],
  // Settle, then a short rising roll as she straightens. Stop before speech.
  [108, 'Light'], [115, 'Medium'], [121, 'Medium'], [126, 'Heavy', 52],
  // Two quiet footfalls after the line. The fingertip meets the glass.
  [191, 'Light'], [207, 'Light'], [223, 'Rigid'],
];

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
