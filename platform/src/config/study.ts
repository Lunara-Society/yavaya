/** "Repasa para tu examen" (docs/STUDY.md): cards that come back on the day they are needed. */
export const STUDY = {
  /** Of one set, and how many sets one telephone keeps. */
  cards: 150, sets: 20,
  /** Letters of each side, and of the name. */
  side: 240, name: 60,
  /** A card that was not known comes back after this many others, while it is still fresh. */
  again: 3,
  /** Each time that it is known it waits longer, in days. From `known` on, it counts as learned. */
  waits: [0, 1, 3, 7, 14, 30], known: 3,
  /** The longest link that messengers pass on whole, and the most that is read out of one. */
  link: 6_000, unpacked: 100_000,
} as const;
