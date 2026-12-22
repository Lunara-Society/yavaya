import { useEffect, useMemo, useRef } from 'react';
import { Animated, Image, Platform, Pressable, StyleSheet, View, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { tap, useStill } from '../hub/feel';
import { READ as W } from '../words/read';
import type { Page, Piece, Spot } from './readFacts';

/**
 * The paper itself. While it is read, what is not being said goes dark, the paper comes closer, and a marker slides from
 * word to word with the voice. When nothing is being read, it is seen whole.
 */
const CLOSEST = 3.2;
const watch = (what: string) => ((globalThis as { WATCH?: string[] }).WATCH ?? []).includes(what);
/** What is being said takes this much of the width. */
const FILL = 0.9;
/** The line being said stays a little above the middle, so what comes next is seen under it. */
const EYE = 0.42;
const GLIDE = { stiffness: 90, damping: 20, mass: 0.9, useNativeDriver: true } as const;
const SLIDE = { stiffness: 420, damping: 36, mass: 0.7, useNativeDriver: true } as const;
/** The marker is one box, stretched to each word. */
const BOX = { width: 100, height: 40 };
const ROOM = { side: 0.16, up: 0.2 };
const HOLE = { side: 0.45, up: 0.34 };

/** As a marker pen, it tints the paper and leaves the letters dark. Before Android 10 colours cannot be mixed so: it is see-through. */
const MIXES = Platform.OS !== 'android' || Number(Platform.Version) >= 29;
const INK: ViewStyle = MIXES ? { backgroundColor: '#FFC95C', mixBlendMode: 'multiply' } : { backgroundColor: 'rgba(255,201,92,0.4)' };

type Box = { x: number; y: number; width: number; height: number; turn: number };
/** A place on the paper as a box that leans like its letters, with some room around them. */
function boxOf(at: Spot, room: { side: number; up: number }): Box {
  const [ax = 0, ay = 0, bx = 0, by = 0, , , dx = 0, dy = 0] = at;
  const [width, height] = [Math.hypot(bx - ax, by - ay), Math.hypot(dx - ax, dy - ay)];
  const turn = Math.atan2(by - ay, bx - ax);
  const [side, up] = [height * room.side, height * room.up];
  return { x: ax - Math.cos(turn) * side + Math.sin(turn) * up, y: ay - Math.sin(turn) * side - Math.cos(turn) * up, width: width + side * 2, height: height + up * 2, turn };
}
function outline(at: Spot): string {
  const { x, y, width, height, turn } = boxOf(at, HOLE);
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const corner = (along: number, down: number) => `${(x + c * along - s * down).toFixed(1)} ${(y + s * along + c * down).toFixed(1)}`;
  return `M${corner(0, 0)}L${corner(width, 0)}L${corner(width, height)}L${corner(0, height)}Z`;
}
/** From where to where, across the paper, the lines of a piece go. */
function across(lines: readonly Spot[]): { from: number; to: number } {
  const xs = lines.flatMap((line) => line.filter((_, i) => i % 2 === 0));
  return { from: Math.min(...xs), to: Math.max(...xs) };
}
const between = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));

export function Paper({ page, piece, word, width, height, onTouch }: { page: Page; piece: Piece | null; word: number; width: number; height: number; /** Where it was touched, in the photo's own points. */ onTouch: (x: number, y: number) => void }) {
  const still = useStill();
  const scale = width / page.width;
  const tall = page.height * scale;
  const view = useRef({ x: new Animated.Value(0), y: new Animated.Value(0), k: new Animated.Value(1) }).current;
  const marker = useRef({ x: new Animated.Value(0), y: new Animated.Value(0), wide: new Animated.Value(0), high: new Animated.Value(0), turn: new Animated.Value(0), shown: new Animated.Value(0) }).current;
  const look = useRef({ x: 0, y: 0, k: 1 });
  const at = piece?.places[word]?.at;
  const spot = at ?? piece?.lines[0];

  // How close: the same for a whole piece, so the paper does not come and go with every line.
  const reach = useMemo(() => (piece ? across(piece.lines) : { from: 0, to: page.width }), [page.width, piece]);
  useEffect(() => {
    const whole = Math.min(1, height / tall);
    const k = spot ? Math.max(between((page.width * FILL) / (reach.to - reach.from), 1, CLOSEST), whole) : whole;
    const line = piece && at ? piece.lines.find((other) => holds(other, at)) ?? at : spot;
    const box = line ? boxOf(line, HOLE) : { y: 0, height: page.height };
    // Across, it stays on the whole piece; down, it goes with the line.
    const middle = { x: ((reach.from + reach.to) / 2) * scale * k, y: (box.y + box.height / 2) * scale * k };
    const [wide, high] = [width * k, tall * k];
    const next = {
      k,
      x: wide <= width ? (width - wide) / 2 : between(width / 2 - middle.x, width - wide, 0),
      y: high <= height ? (height - high) / 2 : between(height * (spot ? EYE : 0.5) - middle.y, height - high, 0),
    };
    look.current = next;
    if (still) { view.x.setValue(next.x); view.y.setValue(next.y); view.k.setValue(next.k); return; }
    Animated.parallel([Animated.spring(view.x, { toValue: next.x, ...GLIDE }), Animated.spring(view.y, { toValue: next.y, ...GLIDE }), Animated.spring(view.k, { toValue: next.k, ...GLIDE })]).start();
  }, [at, height, page.height, page.width, piece, reach, scale, spot, still, tall, view, width]);

  const was = useRef<Piece | null>(null);
  useEffect(() => {
    const box = at ? boxOf(at, ROOM) : null;
    // It slides along a sentence; to another one, it does not cross the paper.
    const jump = still || was.current !== piece;
    was.current = box ? piece : null;
    Animated.timing(marker.shown, { toValue: box ? 1 : 0, duration: 160, useNativeDriver: true }).start();
    if (!box) return;
    const goals = [[marker.x, box.x * scale], [marker.y, box.y * scale], [marker.wide, (box.width * scale) / BOX.width], [marker.high, (box.height * scale) / BOX.height], [marker.turn, box.turn]] as const;
    if (jump) goals.forEach(([value, goal]) => value.setValue(goal));
    else Animated.parallel(goals.map(([value, goal]) => Animated.spring(value, { toValue: goal, ...SLIDE }))).start();
  }, [at, marker, piece, scale, still]);

  const dark = useMemo(() => (piece ? `M0 0H${page.width}V${page.height}H0Z${piece.lines.map(outline).join('')}` : ''), [page.height, page.width, piece]);
  const touch = (x: number, y: number) => {
    const { x: left, y: top, k } = look.current;
    tap();
    onTouch((x - left) / k / scale, (y - top) / k / scale);
  };
  return (
    <Pressable accessibilityRole="image" accessibilityLabel={W.paper} onPress={(event) => touch(event.nativeEvent.locationX, event.nativeEvent.locationY)} style={[styles.window, { width, height }]}>
      <Animated.View pointerEvents="none" style={[styles.paper, { width, height: tall, transform: [{ translateX: view.x }, { translateY: view.y }, { scale: view.k }] }]}>
        <Image source={{ uri: page.uri }} style={StyleSheet.absoluteFill} accessibilityIgnoresInvertColors />
        {dark && !watch('nosvg') ? <Svg style={StyleSheet.absoluteFill} viewBox={`0 0 ${page.width} ${page.height}`}><Path d={dark} fill="#04060A" fillOpacity={0.66} fillRule="evenodd" /></Svg> : null}
        {watch('nomarker') ? null : <Animated.View style={[styles.marker, { opacity: marker.shown, transform: [{ translateX: marker.x }, { translateY: marker.y }, { rotate: marker.turn.interpolate({ inputRange: [-Math.PI, Math.PI], outputRange: ['-180deg', '180deg'] }) }, { scaleX: marker.wide }, { scaleY: marker.high }] }, watch('noblend') && { mixBlendMode: 'normal' as const, opacity: 0.4 }]} />}
      </Animated.View>
      <View pointerEvents="none" style={styles.edge} />
    </Pressable>
  );
}

/** Whether a word stands on this line. */
function holds(line: Spot, at: Spot): boolean {
  const { x, y, width, height, turn } = boxOf(line, HOLE);
  const [mx, my] = [((at[0] ?? 0) + (at[4] ?? 0)) / 2 - x, ((at[1] ?? 0) + (at[5] ?? 0)) / 2 - y];
  const [along, down] = [mx * Math.cos(turn) + my * Math.sin(turn), my * Math.cos(turn) - mx * Math.sin(turn)];
  return along >= 0 && along <= width && down >= 0 && down <= height;
}

const styles = StyleSheet.create({
  window: { borderRadius: 22, overflow: 'hidden', backgroundColor: '#07090D', boxShadow: '0 18px 34px rgba(0,0,0,0.55)' },
  paper: { position: 'absolute', left: 0, top: 0, transformOrigin: 'top left' },
  marker: { position: 'absolute', left: 0, top: 0, ...BOX, borderRadius: 5, transformOrigin: 'top left', ...INK },
  edge: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, borderRadius: 22, boxShadow: 'inset 0 1px 0 rgba(255,231,186,0.22), inset 0 -1px 0 rgba(0,0,0,0.6)' },
});
