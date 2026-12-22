import * as THREE from 'three';
import { damp, type Gl, type Scene3D } from './kit.ts';
import type { Turnable } from './orbit.ts';
import { ground, makePieces, matter } from './parts.ts';
import { makeTable } from './table.ts';

/**
 * Money as something with weight: columns of cut stone, each made of parts, as tall as what they are
 * worth. Gold is what stays with the member; everything else is stone.
 */
export type Part = { key: string; value: number; kind: 'stone' | 'clay' | 'gold' };
export type ColumnsScene = Scene3D & Turnable & {
  setColumns: (columns: ReadonlyArray<readonly Part[]>) => void;
  /** The outer edge of a part on the view at half its height, 0 to 1 across and down, for its words. */
  anchor: (column: number, part: number, side: 'left' | 'right') => { x: number; y: number } | null;
};

const MOST_COLUMNS = 3;
const MOST_PARTS = 5;
const TALL = 1.55;
const WIDE = 0.46;
const GAP = 0.34;
const SEAM = 0.012;
const FAR_ONE = 4.5;
const FAR_MANY = 5.9;
const CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const;
const TINT: Record<Part['kind'], [number, number, number]> = { stone: [0.17, 0.18, 0.21], clay: [0.34, 0.16, 0.095], gold: [0.62, 0.44, 0.19] };
const range = (n: number) => Array.from({ length: n }, (_, i) => i);

export function createColumnsScene(gl: Gl, width: number, height: number): ColumnsScene {
  const view = makeTable(gl, width, height, { far: FAR_ONE, high: TALL * 0.46, turn: -0.42, tilt: 0.3, lowest: 0.06, highest: 0.9 });
  const blocks = makePieces(new THREE.BoxGeometry(1, 1, 1), matter(/* glsl */ `
    vec3 q = vAt * vSize;
    float gold = vFact.x;
    vec3 far = abs(vAt) * vSize, half3 = vSize * .5;
    /* The arris: every cut edge is worn a little and catches the light. */
    vec3 near = smoothstep(half3 - .016, half3 - .002, far);
    float arris = clamp(near.x * near.y + near.y * near.z + near.x * near.z, 0., 1.);
    float brushed = noise(vec2(q.x * 7. + q.z * 7., q.y * 260.));
    c *= mix(.84 + .26 * noise(vec2(q.x + q.z, q.y) * 34.), .80 + .34 * brushed, gold);
    c += (vec3(.95, .76, .48) * mix(.16, .30, gold)) * arris;
    shine = mix(.20, .95, gold);`), MOST_COLUMNS * MOST_PARTS);
  view.table.add(ground(2.2), blocks.mesh);

  let goal: Part[][] = [];
  const tall = range(MOST_COLUMNS * MOST_PARTS).map(() => 0);
  let places: Array<[number, number, number]> = [];

  const lay = () => {
    const across = goal.length * WIDE + (goal.length - 1) * GAP;
    places = [];
    let n = 0;
    goal.forEach((parts, column) => {
      let y = 0;
      const x = -across / 2 + WIDE / 2 + column * (WIDE + GAP);
      range(MOST_PARTS).forEach((p) => {
        const i = column * MOST_PARTS + p;
        const part = parts[p];
        const h = tall[i]!;
        places[i] = [x, y + h / 2, 0];
        if (part && h > 0.004) { blocks.set(n, { at: [x, y + h / 2, 0], size: [WIDE, Math.max(0.002, h - SEAM), WIDE], tint: TINT[part.kind], fact: [part.kind === 'gold' ? 1 : 0, 0, 0, 0] }); n += 1; }
        y += h;
      });
    });
    blocks.mesh.count = n;
  };

  return {
    drag: view.orbit.drag,
    release: view.orbit.release,
    setColumns(columns) {
      goal = columns.slice(0, MOST_COLUMNS).map((parts) => parts.slice(0, MOST_PARTS));
      // Two or more leave less room at the sides for their words: a step back.
      view.look({ far: goal.length > 1 ? FAR_MANY : FAR_ONE });
    },
    anchor(column, part, side) {
      const at = places[column * MOST_PARTS + part];
      if (!at) return null;
      // However the table is turned, one of the four upright edges is the outermost: words start there and never cover the stone.
      const edges = CORNERS.flatMap(([x, z]) => view.project(at[0] + x * (WIDE / 2), at[1], z * (WIDE / 2)) ?? []);
      if (edges.length === 0) return null;
      const outer = side === 'left' ? Math.min(...edges.map((edge) => edge.x)) : Math.max(...edges.map((edge) => edge.x));
      return { x: outer, y: edges.reduce((sum, edge) => sum + edge.y, 0) / edges.length };
    },
    frame(dt) {
      const highest = Math.max(1e-6, ...goal.map((parts) => parts.reduce((sum, part) => sum + Math.max(0, part.value), 0)));
      tall.forEach((h, i) => { const value = goal[Math.floor(i / MOST_PARTS)]?.[i % MOST_PARTS]?.value ?? 0; tall[i] = damp(h, (Math.max(0, value) / highest) * TALL, 6, dt); });
      lay();
      view.draw(dt);
    },
    resize: view.resize,
    dispose: view.dispose,
  };
}
