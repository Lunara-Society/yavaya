import type { Stage } from '../lens';
import type { Kit } from '../matter';
import type { Faces } from '../letters';

/** What a member chose: everything that a set needs to be built. */
export type Order = {
  words: { name: string; line: string; price: string; contact: string };
  /** Their photos, already as small as they need to be. */
  photos: readonly HTMLCanvasElement[];
  /** The colour of the set, one of ours (config/studio-3d.ts). */
  tint: Tint;
  seconds: number;
  /** Width of the picture over its height. */
  aspect: number;
};
export type Tint = { deep: string; main: string; pale: string; metal: 'gold' | 'copper' | 'steel'; fill: string };
export type Build = (kit: Kit, faces: Faces, order: Order) => Stage;
