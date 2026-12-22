import { partsOf, whole } from './lessons.ts';
import { strokesOf } from './paths.ts';
import { PICTURES, type PictureName } from './pictures.ts';
import { shapeOf, write, type Dot, type Stroke, type Writing } from './shapes.ts';
import { roadOf, type Road, type Spot } from './trace.ts';

/** What is cut into the stone: a word, what it means above it, or only one of both. */
export type Plate = {
  road: Road;
  thick: number;
  lines: readonly number[];
  /** How wide each stroke is next to the word's: a drawing has finer lines. */
  sizes: readonly number[];
  /** Where the gold is when the drawing is full, and then after each syllable. */
  ends: readonly Spot[];
};

const GRID = 48;
/** Of the stone's height, what a word takes when it has a picture over it. */
const WORD = 0.44;
const TOP = 0.045;
/** Half of a drawing's line, on its own grid. */
const LINE = 0.95;

const lift = ({ strokes, lines, ...rest }: Writing, by: number): Writing => ({ ...rest, strokes: strokes.map((stroke) => stroke.map(([x, y]): Dot => [x, y + by])), lines: [lines[0] + by, lines[1] + by] });

/** `word` in syllables, or nothing. Alone, a word or a picture takes the whole stone. */
export function plateOf(word: string, tall: number, picture?: PictureName): Plate {
  const share = picture ? WORD : 1;
  const text = lift(write(whole(word), tall * share), 0);
  const grid = word ? (tall * (1 - WORD) - TOP) / GRID : (tall - TOP * 2) / GRID;
  const drawing: Stroke[] = picture ? strokesOf(PICTURES[picture]).map((stroke) => stroke.map(([x, y]): Dot => [0.5 + (x - GRID / 2) * grid, tall - TOP - y * grid])) : [];
  // With nothing written there is no line to write on, and the drawing is measured by itself.
  const thick = word ? text.thick : LINE * grid;
  const road = roadOf({ ...text, thick, tall, strokes: [...drawing, ...text.strokes] });
  const ends = partsOf(word).reduce<number[]>((all, part) => [...all, all.at(-1)! + [...part].reduce((sum, letter) => sum + (shapeOf(letter)?.strokes.length ?? 0), 0)], [drawing.length]);
  return {
    road, thick, lines: word ? text.lines : [],
    sizes: road.strokes.map((_, i) => (i < drawing.length ? (LINE * grid) / thick : 1)),
    ends: ends.map((stroke) => ({ stroke, at: 0 })),
  };
}
/** A smooth stone, with one line to write on or none. */
export const blankOf = (tall: number, thick: number, line = true): Plate => ({ road: roadOf({ strokes: [], thick, tall, lines: [0, 0] }), thick, lines: line ? [tall * 0.32] : [], sizes: [], ends: [] });
