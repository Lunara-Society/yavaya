/** "Tus papeles en un PDF" (docs/roxi/PAPERS.md). The sizes are Yavaya's own: what an office can read, and what a form accepts. */
export const PAPERS = {
  pages: 20,
  /** The longest side of the photo that is kept on the telephone while they work, and of the one that is shown. */
  keep: 2600,
  show: 900,
  find: 320,
  small: 460,
  name: 60,
} as const;
/** How many dots the longest side of each page has, and how much the JPEG is squeezed. */
export const PAPER_SIZES = { good: { side: 2000, squeeze: 0.8 }, light: { side: 1300, squeeze: 0.6 } } as const;
export type PaperSize = keyof typeof PAPER_SIZES;
/** An identity card in points: 85.6 by 53.98 mm (ISO/IEC 7810, ID-1). */
export const CARD_POINTS = { long: 242.65, short: 153.01 } as const;
