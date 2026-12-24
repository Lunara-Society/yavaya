/**
 * Yavaya's own 3D studio, for everybody (docs/STUDIO-3D.md). The owner's words,
 * 24 December 2026: "Open our 3D Studio for everyone. Do not open Muse 2 for
 * anyone. Just our own 3D rendering so people can create something, ads etc.
 * $2 per month to access it". The same day, before it opened: "instead of $2
 * we will do $5".
 *
 * Nothing of it is made outside: the member's own telephone draws and writes
 * the film, so it costs us nothing and their photos never leave it.
 */
export const STUDIO_3D = {
  /** While it is false nobody can begin to pay. Who already paid keeps it. */
  open: true,
  /** Said in words too (terms, page, status): tests/unit/studio-3d.test.ts holds them together. */
  priceMinor: 500,
  currency: 'USD',
} as const;

export const SET_KEYS = ['valla', 'letras', 'mesa', 'vitrina', 'caja', 'cafe', 'frasco', 'botella'] as const;
export type SetKey = (typeof SET_KEYS)[number];
/** How many photos each set can show, and what the set itself already says: the rest is written over the picture. */
export const SET_OF: Record<SetKey, { photos: number; says: readonly ('name' | 'line' | 'price' | 'contact')[] }> = {
  valla: { photos: 1, says: ['name', 'price'] },
  letras: { photos: 1, says: ['name'] },
  mesa: { photos: 4, says: ['name', 'price'] },
  vitrina: { photos: 1, says: ['name'] },
  caja: { photos: 1, says: ['name', 'contact'] },
  cafe: { photos: 1, says: ['name', 'line'] },
  frasco: { photos: 1, says: ['name', 'line'] },
  botella: { photos: 1, says: ['name', 'line'] },
};

/** The colours of a set, dark to light, its metal, and what is in a jar. */
export const TINTS = {
  terracota: { deep: '#4a2b20', main: '#c78f78', pale: '#e3bba6', metal: 'gold', fill: '#c8730f' },
  selva: { deep: '#1f3328', main: '#7f9a80', pale: '#b9c9b2', metal: 'gold', fill: '#6d7f2c' },
  mar: { deep: '#17343f', main: '#6f9ba6', pale: '#b3cdd0', metal: 'steel', fill: '#e7dcc6' },
  arena: { deep: '#3d3023', main: '#cbb390', pale: '#e8dac0', metal: 'copper', fill: '#dc9a2c' },
  jamaica: { deep: '#4a1a26', main: '#b5667a', pale: '#e0b0b6', metal: 'gold', fill: '#8a1a30' },
  cal: { deep: '#2c2d30', main: '#cfcac1', pale: '#ebe7df', metal: 'steel', fill: '#efe5d2' },
} as const;
export type TintKey = keyof typeof TINTS;
export const TINT_KEYS = Object.keys(TINTS) as TintKey[];

export const SHAPES = {
  tall: { width: 1080, height: 1920 },
  square: { width: 1080, height: 1080 },
  wide: { width: 1920, height: 1080 },
} as const;
export type ShapeKey = keyof typeof SHAPES;
export const SHAPE_KEYS = Object.keys(SHAPES) as ShapeKey[];

export const LENGTHS = [6, 10, 15] as const;
export type Length = (typeof LENGTHS)[number];
export const FPS = 30;
/** How many exposures make one picture. More is softer light, and more time. */
export const FINISHES = { quick: 10, fine: 28 } as const;
export type Finish = keyof typeof FINISHES;
/** A single picture to print or to post has all the time in the world. */
export const STILL_EXPOSURES = 96;
/** How long each text may be. */
export const TEXT_MAX = { name: 32, line: 60, price: 18, contact: 40 } as const;
