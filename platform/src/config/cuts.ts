/**
 * "¿Cómo lo corto?" (docs/CUTS.md): how to cut what somebody needs out of what is sold, and throw away as little as possible.
 * Every length is kept in tenths of a millimetre, whole: an inch is 254 of them and a foot 3,048, and nothing is rounded twice.
 */
export const CUT_UNITS = { m: 10_000, cm: 100, in: 254, ft: 3_048 } as const;
export type CutUnit = keyof typeof CUT_UNITS;
export const isCutUnit = (value: unknown): value is CutUnit => typeof value === 'string' && Object.hasOwn(CUT_UNITS, value);

/** What is cut. The name is only for the sentences: "compra 3 varillas". */
export const CUT_THINGS = ['rod', 'tube', 'board', 'other'] as const;
export type CutThing = (typeof CUT_THINGS)[number];
export const isCutThing = (value: unknown): value is CutThing => (CUT_THINGS as readonly unknown[]).includes(value);

export const CUT_RULES = {
  /** What each blade takes with it, in tenths of a millimetre: a hacksaw, a grinder's disc, a wood saw, or shears, that take nothing. */
  blades: { shears: 0, hacksaw: 15, disc: 30, saw: 35 },
  /** Different lengths, and pieces in all. */
  lines: 12, pieces: 400,
  /** How long the search for a better way may go on, in steps. A telephone does them in well under a second. */
  tries: 160, steps: 120_000,
  /** The longest that is taken for a bar: 100 metres of hose. */
  longest: 1_000_000,
} as const;
export type Blade = keyof typeof CUT_RULES.blades;
export const isBlade = (value: unknown): value is Blade => typeof value === 'string' && Object.hasOwn(CUT_RULES.blades, value);
