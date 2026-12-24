import * as THREE from 'three';

/**
 * Letters that stand on the ground. The outlines of our two typefaces were
 * taken out once (tools/estudio/letters.py) and are cut into solid shapes here.
 */
type Face = { cap: number; x: number; letters: Record<string, [number, string]>; kern: Record<string, number> };
export type Faces = Record<'serif' | 'sans', Face>;
export type FaceName = keyof Faces;

let asked: Promise<Faces> | null = null;
export const loadFaces = (): Promise<Faces> => (asked ??= fetch('/estudio/letters.json').then((answer) => {
  if (!answer.ok) throw new Error('letters');
  return answer.json() as Promise<Faces>;
}).catch((error) => { asked = null; throw error; }));

/** One step of an outline. Matches "M10 20", "Q1 2 3 4", "L-5,6", "H12", "V-3", "Z"; what is not one is left out. Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%28%5BMLHVQCZ%5D%29%28%5B%5EMLHVQCZ%5D*%29 */
const STEP = /([MLHVQCZ])([^MLHVQCZ]*)/g;
/** The numbers of a step. Matches "-12", "7.5"; rejects letters. Tester: https://regex101.com/?flavor=javascript&flags=g&regex=-%3F%5Cd%2B%28%3F%3A%5C.%5Cd%2B%29%3F */
const NUMBER = /-?\d+(?:\.\d+)?/g;

function trace(path: THREE.ShapePath, outline: string, shift: number): void {
  let [x, y] = [0, 0];
  for (const [, kind, rest] of outline.matchAll(STEP)) {
    const n = (rest!.match(NUMBER) ?? []).map(Number);
    if (kind === 'M') {
      [x, y] = [n[0]!, n[1]!];
      path.moveTo(x + shift, y);
      // What follows a move without a letter of its own are lines.
      for (let i = 2; i + 1 < n.length; i += 2) { [x, y] = [n[i]!, n[i + 1]!]; path.lineTo(x + shift, y); }
    } else if (kind === 'L') for (let i = 0; i + 1 < n.length; i += 2) { [x, y] = [n[i]!, n[i + 1]!]; path.lineTo(x + shift, y); }
    else if (kind === 'H') n.forEach((value) => { x = value; path.lineTo(x + shift, y); });
    else if (kind === 'V') n.forEach((value) => { y = value; path.lineTo(x + shift, y); });
    else if (kind === 'Q') for (let i = 0; i + 3 < n.length; i += 4) { path.quadraticCurveTo(n[i]! + shift, n[i + 1]!, n[i + 2]! + shift, n[i + 3]!); [x, y] = [n[i + 2]!, n[i + 3]!]; }
    else if (kind === 'C') for (let i = 0; i + 5 < n.length; i += 6) { path.bezierCurveTo(n[i]! + shift, n[i + 1]!, n[i + 2]! + shift, n[i + 3]!, n[i + 4]! + shift, n[i + 5]!); [x, y] = [n[i + 4]!, n[i + 5]!]; }
  }
}

/** What our typefaces can write. Anything else (an emoji, another alphabet) is left out rather than shown as a box. */
export const writable = (faces: Faces, face: FaceName, text: string): string => [...text.normalize('NFC')].filter((letter) => faces[face].letters[letter]).join('').replace(/ +/g, ' ').trim();

export type Letter = { geometry: THREE.ExtrudeGeometry; /** Where its left side starts, in metres. */ x: number; wide: number };
/** A line of solid letters, each on its own, standing at y = 0. `high` is a capital's height. */
export function solidLine(faces: Faces, face: FaceName, text: string, high: number, deep: number, bevel: number, tracking = 0.01): { letters: Letter[]; wide: number } {
  const from = faces[face];
  const k = high / from.cap;
  const letters: Letter[] = [];
  let x = 0;
  [...text].forEach((letter, i, all) => {
    const own = from.letters[letter];
    if (!own) return;
    const path = new THREE.ShapePath();
    trace(path, own[1], 0);
    const shapes = path.toShapes();
    if (shapes.length) {
      const geometry = new THREE.ExtrudeGeometry(shapes, { depth: (deep - bevel * 2) / k, bevelEnabled: true, bevelThickness: bevel / k, bevelSize: (bevel * 0.7) / k, bevelOffset: (-bevel * 0.7) / k, bevelSegments: 4, curveSegments: 10 });
      geometry.scale(k, k, k);
      geometry.translate(0, 0, bevel);
      letters.push({ geometry, x: x * k, wide: own[0] * k });
    }
    x += own[0] + (from.kern[letter + (all[i + 1] ?? '')] ?? 0) + tracking * 1000;
  });
  return { letters, wide: Math.max(0, x - tracking * 1000) * k };
}

/** Breaks a name into at most `most` lines of similar width. */
export function lines(text: string, most: number, long = 9): string[] {
  const words = text.split(' ').filter(Boolean);
  if (words.length < 2 || text.length <= long) return [words.join(' ')];
  let best = [words.join(' ')];
  const widest = (rows: readonly string[]) => Math.max(...rows.map((row) => row.length));
  const cut = (from: number, rows: string[]) => {
    if (from === words.length) { if (widest(rows) < widest(best) || (widest(rows) === widest(best) && rows.length < best.length)) best = rows; return; }
    if (rows.length === most) return;
    for (let to = from + 1; to <= words.length; to += 1) cut(to, [...rows, words.slice(from, to).join(' ')]);
  };
  cut(0, []);
  return best;
}
