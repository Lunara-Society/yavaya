import { useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { failed } from '../alerts/health';
import { createSlabScene, tallOf } from '../engine/slabScene';
import { Stage3D } from '../engine/Stage3D';
import { done, tap, useStill } from '../hub/feel';
import { ink, words } from '../hub/material';
import { useScene } from '../hub/useScene';
import { LETTERS as W } from '../words/letters';
import type { Plate } from './plate';
import type { Dot, Stroke } from './shapes';
import { BEGIN, follow, isDone, type Spot } from './trace';

/**
 * The black stone everything is written on. It shows a word with gold in it, or waits for a finger to pour it, or is left
 * smooth for somebody to write as they like.
 */
const EDGES = 40;
const WIDEST = 460;
/** Its height for its width, and at most so much of the screen: of a short one, less. */
const SHAPE = 1;
const SHARE = { tall: 0.44, short: 0.385 };
const SHORT = 720;
/** A finger that moves fast is followed all the way, not only where the phone saw it. */
const STEP = 0.02;
/** A hand that rests still writes nothing. */
const MOVED = 0.007;
/** The line goes only so much of the way to the finger each time: a hand that shakes writes a line that does not. */
const STEADY = 0.62;
/** Half of the line somebody writes freely with. */
export const PEN = 0.017;
/** The gold has to get to the end before it is said that it did. */
const ARRIVES_MS = 320;

export function useStoneSize(shape: number = SHAPE): { width: number; height: number; tall: number } {
  const window = useWindowDimensions();
  const width = Math.min(window.width - EDGES, WIDEST);
  const height = Math.round(Math.min(width * shape, window.height * (window.height < SHORT ? SHARE.short : SHARE.tall)));
  return { width, height, tall: tallOf(width, height) };
}

type Props = {
  size: { width: number; height: number };
  plate: Plate | null;
  /** How far the gold goes, and how long it takes: 0 when it was there already. */
  gold?: Spot;
  seconds?: number;
  /** When there is one, a finger pours it. Told once, when it is full. */
  onFull?: () => void;
  /** Told when the gold moves on: whoever waits for it knows that somebody is there. */
  onMove?: () => void;
  /** Written freely: what there is, and what there is now. */
  written?: readonly Stroke[];
  /** How thick its line is. */
  pen?: number;
  onWrite?: (strokes: readonly Stroke[]) => void;
  /** Counted up: a light goes over it. */
  shines?: number;
  label: string;
  onPress?: () => void;
};

const far = ([ax, ay]: Dot, [bx, by]: Dot) => Math.hypot(ax - bx, ay - by);
const range = (n: number) => Array.from({ length: n }, (_, i) => i + 1);

export function Stone({ size, plate, gold = BEGIN, seconds, onFull, onMove, written, pen = PEN, onWrite, shines = 0, label, onPress }: Props) {
  const still = useStill();
  const free = written !== undefined;
  const shown = useRef<{ scene: unknown; plate: Plate | null | undefined }>({ scene: null, plate: undefined });
  const spot = useRef<Spot>(BEGIN);
  const last = useRef<Dot | null>(null);
  const strokes = useRef<Stroke[]>([]);
  const [moved, setMoved] = useState(0);
  const [strokesFull, setStrokesFull] = useState(0);
  const now = useRef({ plate, onFull, onMove, onWrite, free });
  now.current = { plate, onFull, onMove, onWrite, free };
  const leads = onFull !== undefined;

  const { scene, make, stir } = useScene(createSlabScene, (made) => {
    const before = shown.current;
    const [other, again] = [before.plate !== plate, before.scene !== made];
    shown.current = { scene: made, plate };
    if (other) { spot.current = BEGIN; setStrokesFull(0); }
    if (other || again) made.cut(plate);
    made.guide(leads && !free);
    made.steel(!leads);
    if (free) { strokes.current = [...written]; if (written.length > 0) made.ink(written, pen); return; }
    if (leads) made.pour(spot.current, 0);
    else made.pour(gold, again && !other ? 0 : seconds);
  }, [plate, gold, seconds, leads, free, written, pen]);
  useEffect(() => { if (shines > 0) scene.current?.shine(); }, [scene, shines]);

  const { width, height } = size;
  const finger = useMemo(() => {
    const place = (x: number, y: number): Dot | null => scene.current?.at(x / width, y / height) ?? null;
    const pour = (to: Dot) => {
      const { plate: word, onFull: tell, onMove: move } = now.current;
      if (!word || !tell || isDone(word.road, spot.current)) return;
      const from = last.current ?? to;
      const steps = Math.max(1, Math.ceil(far(from, to) / STEP));
      const before = spot.current;
      spot.current = range(steps).reduce<Spot>((at, i) => follow(word.road, at, [from[0] + ((to[0] - from[0]) * i) / steps, from[1] + ((to[1] - from[1]) * i) / steps]), before);
      if (spot.current === before) return;
      move?.();
      scene.current?.pour(spot.current);
      if (spot.current.stroke === before.stroke) return;
      setStrokesFull(spot.current.stroke);
      if (!isDone(word.road, spot.current)) { tap(); return; }
      done();
      scene.current?.touch(null);
      setTimeout(tell, ARRIVES_MS);
    };
    const write = (to: Dot) => {
      const line = strokes.current.at(-1);
      const end = line?.at(-1);
      if (!line || !end || (line.length > 1 && far(end, to) < MOVED)) return;
      strokes.current = [...strokes.current.slice(0, -1), [...line, [end[0] + (to[0] - end[0]) * STEADY, end[1] + (to[1] - end[1]) * STEADY]]];
      scene.current?.ink(strokes.current, PEN);
    };
    const touch = (x: number, y: number) => {
      const to = place(x, y);
      if (!to) return;
      scene.current?.touch(to);
      if (now.current.free) write(to); else pour(to);
      last.current = to;
      setMoved((n) => n + 1);
    };
    const lift = () => {
      last.current = null;
      scene.current?.touch(null);
      if (now.current.free) now.current.onWrite?.(strokes.current);
      setMoved((n) => n + 1);
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: ({ nativeEvent: { locationX, locationY } }) => {
        last.current = null;
        const start = place(locationX, locationY);
        // A dot is a line that goes nowhere.
        if (now.current.free && start) { tap(); strokes.current = [...strokes.current, [start, [start[0], start[1] - MOVED / 2]]]; }
        touch(locationX, locationY);
      },
      onPanResponderMove: ({ nativeEvent: { locationX, locationY } }) => touch(locationX, locationY),
      onPanResponderRelease: lift,
      onPanResponderTerminate: lift,
    });
  }, [height, scene, width]);

  const hands = leads || free;
  return (
    <View style={[styles.stone, size]}>
      <Stage3D make={make} scene={scene} active still={still} stir={stir + moved} onFail={(error) => failed(error, 'letters')} style={StyleSheet.absoluteFill} fallback={<Flat plate={plate} full={leads ? strokesFull : gold.stroke} />} />
      {hands
        ? <View accessible accessibilityLabel={label} style={StyleSheet.absoluteFill} {...finger.panHandlers} />
        : <Pressable accessibilityRole={onPress ? 'button' : 'image'} accessibilityLabel={label} disabled={!onPress} onPress={onPress} style={StyleSheet.absoluteFill} />}
    </View>
  );
}

/** Under the stone and not over it, so that the stone stays where it is whatever is said. */
export const Caption = ({ children }: { children: string }) => <Text style={[words.soft, styles.caption]}>{children}</Text>;

const ONE = 1000;
/** On a phone that cannot draw the stone: the same strokes, flat. Each turns gold when it is full. */
function Flat({ plate, full }: { plate: Plate | null; full: number }) {
  if (!plate) return <View style={[StyleSheet.absoluteFill, styles.flat]} />;
  const tall = Math.max(...plate.road.strokes.flatMap(({ points }) => points.map(([, y]) => y)), plate.lines[1] ?? 0) + 0.08;
  return (
    <View style={[StyleSheet.absoluteFill, styles.flat]} accessibilityLabel={W.traceTitle}>
      <Svg width="100%" height="100%" viewBox={`0 0 ${ONE} ${tall * ONE}`}>
        {plate.road.strokes.map(({ points }, i) => (
          <Path key={i} d={points.map(([x, y], n) => `${n === 0 ? 'M' : 'L'}${(x * ONE).toFixed(1)} ${((tall - y) * ONE).toFixed(1)}`).join('')} fill="none" stroke={i < full ? ink.gold : '#2A2B2F'}
            strokeWidth={plate.thick * (plate.sizes[i] ?? 1) * 2 * ONE} strokeLinecap="round" strokeLinejoin="round" />
        ))}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  stone: { alignSelf: 'center' },
  caption: { textAlign: 'center', minHeight: 21, paddingHorizontal: 6 },
  flat: { backgroundColor: '#121418', borderRadius: 24 },
});
