/**
 * The colours and the ways of a poster. Each colour is a set of five that go together, chosen so that what is written can be
 * read on a cheap telephone in the sun: tests/unit/poster.test.ts measures every one of them.
 */
export type Palette = { /** What is behind everything. */ ground: string; /** What is written on it. */ ink: string; /** The plate of the price, the weave and the lines. */ accent: string; onAccent: string };

export const PALETTES = {
  mango: { ground: '#f7b32b', ink: '#2b1206', accent: '#a61c17', onAccent: '#fff6e2' },
  achiote: { ground: '#9c1f19', ink: '#fff4dc', accent: '#ffc83d', onAccent: '#2b1206' },
  selva: { ground: '#0f4d3a', ink: '#f7f0dc', accent: '#f7b32b', onAccent: '#1b1206' },
  lago: { ground: '#123f79', ink: '#f7f3e6', accent: '#ffc83d', onAccent: '#101a30' },
  jamaica: { ground: '#9a1a48', ink: '#fff3ec', accent: '#ffd34d', onAccent: '#3a0a1e' },
  noche: { ground: '#0b1d22', ink: '#f4ebd8', accent: '#e2b84a', onAccent: '#1a1206' },
  masa: { ground: '#f6ebd3', ink: '#2a1a12', accent: '#ad231c', onAccent: '#fff6e2' },
  papel: { ground: '#ffffff', ink: '#1c1714', accent: '#0f4d3a', onAccent: '#f7f0dc' },
} as const satisfies Record<string, Palette>;
export type PaletteName = keyof typeof PALETTES;
export const PALETTE_NAMES = Object.keys(PALETTES) as PaletteName[];

export const LAYOUTS = ['arch', 'full', 'frame', 'block'] as const;
export type Layout = (typeof LAYOUTS)[number];
