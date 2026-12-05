/**
 * District names that never overlap (Omnis, chapter I, section 06). Each frame
 * the names are placed in order of importance (the focused district first,
 * then the plates nearest the camera), and a name that would touch one
 * already placed steps back into darkness instead of colliding. Pure and
 * worklet-safe (runs on the UI thread every frame; tested under node).
 */

/** A name's box on screen: centre x, top y, width, height. */
export type LabelBox = { cx: number; top: number; w: number; h: number };

/** Approximate advance of one character of the name at its size (Geist Medium ~0.55 em, with room for its shadow). */
const CHAR_EM = 0.64;
/** Space kept between two names, in points: across, and above or below (text shadows and descenders need more). */
export const LABEL_GAP = 6;
export const LABEL_GAP_Y = 9;
/** Names wrap to at most this many lines, as drawn. */
const MAX_LINES = 2;
/** Box widths add on both sides of the centre line, so the gap is counted twice. */
const BOTH_SIDES = 2;

/** Width and height a name takes at a font size, wrapping at `maxW`. */
export function measure(name: string, fontSize: number, lineHeight: number, maxW: number): { w: number; h: number } {
  'worklet';
  const raw = name.length * fontSize * CHAR_EM;
  const lines = raw > maxW ? MAX_LINES : 1;
  return { w: Math.min(raw, maxW), h: lines * lineHeight };
}

function overlaps(a: LabelBox, b: LabelBox): boolean {
  'worklet';
  const apart = Math.abs(a.cx - b.cx) * BOTH_SIDES >= a.w + b.w + LABEL_GAP * BOTH_SIDES;
  return !apart && a.top < b.top + b.h + LABEL_GAP_Y && b.top < a.top + a.h + LABEL_GAP_Y;
}

/**
 * Which names may show: `order` lists the names from most to least important;
 * a name shows unless it overlaps one already shown, or it is hidden (`skip`).
 */
export function placeLabels(boxes: readonly LabelBox[], order: readonly number[], skip: readonly boolean[]): boolean[] {
  'worklet';
  const placed = order.reduce<number[]>((kept, i) => {
    if (skip[i] || kept.some((j) => overlaps(boxes[i], boxes[j]))) return kept;
    return [...kept, i];
  }, []);
  return boxes.map((_, i) => placed.includes(i));
}

/** Importance order: the focused one first, then by depth (nearest the camera first). */
export function importance(focus: number, depth: readonly number[]): number[] {
  'worklet';
  const rank = (i: number) => (i === focus ? Number.POSITIVE_INFINITY : depth[i]);
  return depth.map((_, i) => i).sort((a, b) => rank(b) - rank(a));
}
