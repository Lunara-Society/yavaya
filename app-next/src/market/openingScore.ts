// The 24 fps studio film has one tactile cue. Roxi finishes speaking,
// then her palm fills the lens at 9.375 s, just before the fade to black.
export type Beat = readonly [frame: number, impact: 'Light'];
export const openingBeats: readonly Beat[] = [[225, 'Light']];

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
