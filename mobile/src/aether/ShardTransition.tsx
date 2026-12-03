/* eslint-disable ts-patterns/no-magic-numbers -- geometry: a triangle grid (3 vertices per shard, 2 shards per cell) and the hash channels of its random flights */
import { useEffect, useMemo } from 'react';
import { StyleSheet } from 'react-native';
import { BlurMask, Canvas, Group, ImageShader, Path, Skia, Vertices, useImage } from '@shopify/react-native-skia';
import { Easing, runOnJS, useDerivedValue, useSharedValue, withTiming } from 'react-native-reanimated';
import { sceneArt } from './assets';
import { GOLD, alpha } from './ui';

/** Whole run, assembly then the hand-over fade: within the 700 ms budget. */
const RUN_MS = 680;
/** Progress runs to 1 (assembled) and on to END (the overlay has faded away). */
const END = 1.2;
const FADE_IN = 0.1;
const FADE_OUT = END - 1;
const COLS = 6;
const JITTER = 0.32;
const HALF = 0.5;
const THIRD = 1 / 3;
/** How far a shard starts, as a share of the screen's diagonal, and how much it turns. */
const FLY_MIN = 0.45;
const FLY_RANGE = 0.75;
const SPIN = 2.6;
const SPREAD = 0.9;
/** Outer shards arrive first; the centre lands last. */
const DELAY_CENTRE = 0.32;
const DELAY_RANDOM = 0.12;
const SCALE_FROM = 0.55;
const EDGE_WIDTH = 1.2;
const EDGE_GLOW_WIDTH = 3;
const EDGE_GLOW_BLUR = 4;
const EDGE_REST = 0.12;
const EDGE_FLIGHT = 0.88;
const GLASS_LIGHT = 0.42;
const GLASS_DARK = 0.12;
const SEEDS = [12.9898, 78.233, 43758.5453] as const;

type Pt = { x: number; y: number };
type Shard = { a: Pt; b: Pt; c: Pt; cx: number; cy: number; dx: number; dy: number; rot: number; delay: number; shade: number };

/** A repeatable pseudo-random number in 0..1 for an integer and a channel. */
function rand(n: number, channel: number): number {
  const s = Math.sin(n * SEEDS[0] + channel * SEEDS[1]) * SEEDS[2];
  return s - Math.floor(s);
}

/** The screen cut into a jittered grid of triangles, each with its flight: where it starts, how it turns, when it lands. */
function shardsFor(width: number, height: number): Shard[] {
  const rows = Math.max(COLS, Math.round((COLS * height) / width));
  const cw = width / COLS;
  const ch = height / rows;
  const diag = Math.hypot(width, height);
  const point = (i: number, j: number): Pt => {
    const inner = i > 0 && i < COLS && j > 0 && j < rows;
    const k = j * (COLS + 1) + i;
    return {
      x: i * cw + (inner ? (rand(k, 1) - HALF) * JITTER * cw : 0),
      y: j * ch + (inner ? (rand(k, 2) - HALF) * JITTER * ch : 0),
    };
  };
  const cells = Array.from({ length: COLS * rows }, (_, n) => ({ i: n % COLS, j: Math.floor(n / COLS) }));
  return cells.flatMap(({ i, j }) => {
    const [p00, p10, p01, p11] = [point(i, j), point(i + 1, j), point(i, j + 1), point(i + 1, j + 1)];
    const flip = (i + j) % 2 === 0;
    const tris: [Pt, Pt, Pt][] = flip ? [[p00, p10, p11], [p00, p11, p01]] : [[p00, p10, p01], [p10, p11, p01]];
    return tris.map(([a, b, c], t) => {
      const id = (j * COLS + i) * 2 + t;
      const cx = (a.x + b.x + c.x) * THIRD;
      const cy = (a.y + b.y + c.y) * THIRD;
      const ox = cx - width * HALF;
      const oy = cy - height * HALF;
      const dist = Math.hypot(ox, oy) / (diag * HALF);
      const angle = Math.atan2(oy, ox) + (rand(id, 3) - HALF) * SPREAD;
      const fly = (FLY_MIN + rand(id, 4) * FLY_RANGE) * diag;
      return {
        a, b, c, cx, cy,
        dx: Math.cos(angle) * fly,
        dy: Math.sin(angle) * fly,
        rot: (rand(id, 5) - HALF) * SPIN,
        delay: (1 - Math.min(1, dist)) * DELAY_CENTRE + rand(id, 6) * DELAY_RANDOM,
        shade: rand(id, 7),
      };
    });
  });
}

export type ShardRun = { id: number; scene: string; accent: string };

/**
 * Entering a district (REFERENCE_MATRIX C03, R02, R20, R43): pieces of glass
 * with gold edges fly in from around the screen, turning, and assemble the
 * district's hero art; the overlay then hands over to the live scene beneath,
 * which shows the same art. One Skia canvas with one Vertices draw and one
 * edge path; nothing to touch (pointerEvents none), so it never blocks a tap;
 * a new run or `run` null cancels it. Skipped under reduced motion by the shell.
 */
export function ShardTransition({ run, width, height, onDone }: { run: ShardRun; width: number; height: number; onDone: () => void }) {
  const art = sceneArt(run.scene);
  const image = useImage(art ?? undefined);
  const shards = useMemo(() => shardsFor(width, height), [width, height]);
  const textures = useMemo(() => shards.flatMap((s) => [s.a, s.b, s.c]), [shards]);
  const colors = useMemo(
    () => shards.flatMap((s) => {
      const tone = alpha(run.accent, GLASS_DARK + s.shade * GLASS_LIGHT);
      return [tone, tone, alpha(run.accent, GLASS_DARK)];
    }),
    [shards, run.accent],
  );
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = 0;
    progress.value = withTiming(END, { duration: RUN_MS, easing: Easing.out(Easing.cubic) }, (done) => {
      if (done) runOnJS(onDone)();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run.id]);

  const vertices = useDerivedValue(() => {
    const p = Math.min(1, progress.value);
    return shards.flatMap((s) => {
      const e = Math.max(0, Math.min(1, (p - s.delay) / (1 - s.delay)));
      const k = 1 - e;
      const eased = 1 - k * k * k;
      const left = 1 - eased;
      const angle = s.rot * left;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const scale = SCALE_FROM + (1 - SCALE_FROM) * eased;
      const tx = s.cx + s.dx * left;
      const ty = s.cy + s.dy * left;
      const place = (q: Pt) => {
        const x = (q.x - s.cx) * scale;
        const y = (q.y - s.cy) * scale;
        return { x: tx + x * cos - y * sin, y: ty + x * sin + y * cos };
      };
      return [place(s.a), place(s.b), place(s.c)];
    });
  });

  const edges = useDerivedValue(() => {
    const path = Skia.Path.Make();
    const v = vertices.value;
    v.forEach((q, n) => {
      if (n % 3 === 0) path.moveTo(q.x, q.y);
      else path.lineTo(q.x, q.y);
      if (n % 3 === 2) path.close();
    });
    return path;
  });

  const opacity = useDerivedValue(() => {
    const p = progress.value;
    return Math.min(1, p / FADE_IN) * (1 - Math.max(0, Math.min(1, (p - 1) / FADE_OUT)));
  });
  const edgeOpacity = useDerivedValue(() => EDGE_REST + EDGE_FLIGHT * (1 - Math.min(1, progress.value)));

  return (
    <Canvas style={[StyleSheet.absoluteFill, { width, height }]} pointerEvents="none">
      <Group opacity={opacity}>
        {image ? (
          <Vertices vertices={vertices} textures={textures} mode="triangles">
            <ImageShader image={image} fit="cover" rect={{ x: 0, y: 0, width, height }} />
          </Vertices>
        ) : (
          <Vertices vertices={vertices} colors={colors} mode="triangles" />
        )}
        <Group opacity={edgeOpacity}>
          <Path path={edges} style="stroke" strokeWidth={EDGE_GLOW_WIDTH} color={GOLD.mid}>
            <BlurMask blur={EDGE_GLOW_BLUR} style="normal" />
          </Path>
          <Path path={edges} style="stroke" strokeWidth={EDGE_WIDTH} color={GOLD.light} />
        </Group>
      </Group>
    </Canvas>
  );
}
