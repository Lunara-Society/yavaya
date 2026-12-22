import type { Dot, Stroke, Writing } from './shapes.ts';

/**
 * A finger that follows a groove. The gold goes only where the finger has been, in order and in the direction the hand
 * goes: whoever strays is not wrong, the gold simply waits for them where they left it.
 */
export type Road = {
  strokes: ReadonlyArray<{ points: Stroke; /** How far along each point is. */ along: readonly number[]; length: number }>;
  /** How long all of them are together. */
  length: number;
  /** How near a finger has to be. */
  near: number;
};
export type Spot = { stroke: number; /** How far along that stroke. */ at: number };
export const BEGIN: Spot = { stroke: 0, at: 0 };

const far = ([ax, ay]: Dot, [bx, by]: Dot) => Math.hypot(ax - bx, ay - by);
/** A thumb is wider than a groove, and an unsteady hand is not a mistake. */
const FORGIVES = 3.1;
/** At least this much of the slab, however small the letters. */
const LEAST = 0.075;
/** How far ahead of the gold a finger may jump and still take it along. */
const AHEAD = 0.13;
/** So near its end, a stroke is finished: a part of what a finger may be off, and never more than a part of a short one. */
const NEARLY = { finger: 0.36, stroke: 0.3 };
/** What is as short as this next to a finger is only touched. */
const TOUCHED = 0.4;

export function roadOf({ strokes, thick }: Writing): Road {
  const roads = strokes.map((points) => {
    const along = points.reduce<number[]>((all, point, i) => [...all, i === 0 ? 0 : all[i - 1]! + far(points[i - 1]!, point)], []);
    return { points, along, length: along.at(-1) ?? 0 };
  });
  return { strokes: roads, length: roads.reduce((sum, { length }) => sum + length, 0), near: Math.max(LEAST, thick * FORGIVES) };
}

/** Where on the slab a place of a stroke is. */
export function pointAt(road: Road, { stroke, at }: Spot): Dot {
  const { points, along } = road.strokes[stroke] ?? road.strokes.at(-1)!;
  const next = along.findIndex((sofar) => sofar >= at);
  if (next <= 0) return next === 0 ? points[0]! : points.at(-1)!;
  const [a, b] = [points[next - 1]!, points[next]!];
  const part = (at - along[next - 1]!) / Math.max(1e-9, along[next]! - along[next - 1]!);
  return [a[0] + (b[0] - a[0]) * part, a[1] + (b[1] - a[1]) * part];
}
/** Which way the hand goes there: for the mark that says where to begin. */
export function headingAt(road: Road, { stroke, at }: Spot): Dot {
  const [a, b] = [pointAt(road, { stroke, at }), pointAt(road, { stroke, at: at + 0.02 })];
  const long = far(a, b) || 1;
  return [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
}

/** The other way round: where the gold is when there is so much of it. */
export function spotAt(road: Road, poured: number): Spot {
  const past = road.strokes.reduce<{ left: number; stroke: number }>(({ left, stroke }, { length }, i) => (stroke === i && left > length ? { left: left - length, stroke: i + 1 } : { left, stroke }), { left: poured, stroke: 0 });
  return past.stroke >= road.strokes.length ? { stroke: road.strokes.length - 1, at: road.strokes.at(-1)?.length ?? 0 } : { stroke: past.stroke, at: past.left };
}
/** How much gold there is in all. */
export const pouredAt = (road: Road, { stroke, at }: Spot): number => road.strokes.slice(0, stroke).reduce((sum, { length }) => sum + length, 0) + at;
export const isDone = (road: Road, { stroke }: Spot): boolean => stroke >= road.strokes.length;

/** Where the gold gets to when the finger is here. The same place, when the finger is somewhere else. */
export function follow(road: Road, spot: Spot, finger: Dot): Spot {
  const stroke = road.strokes[spot.stroke];
  if (!stroke) return spot;
  // Of what is just ahead, the place nearest to the finger: never what is behind, nor the far side of a round letter.
  const places = [spot.at, ...stroke.along.filter((sofar) => sofar > spot.at && sofar <= spot.at + AHEAD), Math.min(stroke.length, spot.at + AHEAD)];
  const nearest = places.map((at) => ({ at, off: far(pointAt(road, { ...spot, at }), finger) })).reduce((best, next) => (next.off <= best.off ? next : best));
  if (nearest.off > road.near) return spot;
  const short = stroke.length < road.near * TOUCHED ? stroke.length : Math.min(road.near * NEARLY.finger, stroke.length * NEARLY.stroke);
  return nearest.at >= stroke.length - short ? { stroke: spot.stroke + 1, at: 0 } : { ...spot, at: nearest.at };
}
/** Whether a finger is on the way: near where the gold is waiting. */
export const isNear = (road: Road, spot: Spot, finger: Dot): boolean => !isDone(road, spot) && far(pointAt(road, spot), finger) <= road.near * 1.3;
