import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { gas } from '../engine/insideGas';
import { createInsideScene, type Spot } from '../engine/insideScene';
import { tap as tapMachine } from '../engine/insideTap';
import { toilet } from '../engine/insideToilet';
import { tap, useStill } from '../hub/feel';
import { ink, words } from '../hub/material';
import { Turntable } from '../hub/Turntable';
import { useScene } from '../hub/useScene';
import type { Thing } from '../words/inside';
import { labelsFor, shortName, type Label, type Stand } from './insideFacts';

/** The machine's window, from one side of the phone to the other; and around it, taken apart, the name of each piece. */
const WIDE = 0.92;
const TALLEST = 390;
/** Never more of a small phone than this: what it says has to be read under it. */
const OF_SCREEN = 0.42;
const PAGE = 18;
/** How long its pieces take to get where they go, and how often their names look where they are by then. */
const PARTED_MS = 1500;
const RESTED_MS = 700;
const LOOK_MS = 180;
/** Less than this, as a share of the view, and a name stays where it is. */
const STIRRED = 0.004;

const CREATE = { toilet: createInsideScene(toilet), tap: createInsideScene(tapMachine), gas: createInsideScene(gas) };

type Props = {
  thing: Thing;
  stand: Stand;
  /** Changes when it has to work by itself for that long, even if it stands as before. */
  runs: { at: number; seconds: number };
  names: boolean;
  label: string;
  onPart: (part: string) => void;
};

export function InsideStage({ thing, stand, runs, names, label, onPart }: Props) {
  const still = useStill();
  const { width, height } = useWindowDimensions();
  const high = Math.round(Math.min(TALLEST, width * WIDE, height * OF_SCREEN));
  const { scene, make, stir } = useScene(CREATE[thing], (machine) => {
    machine.pose(stand.pose);
    machine.choose(stand.part);
    machine.glow(stand.glow);
    if (stand.run) machine.run(stand.run);
  }, [stand]);
  useEffect(() => { if (runs.at) scene.current?.run(runs.seconds); }, [runs, scene]);
  const [turning, setTurning] = useState(false);
  const spots = useSpots(names && !turning, useCallback(() => scene.current?.spots() ?? [], [scene]));
  return (
    <View style={styles.window}>
      <Turntable height={high} make={make} scene={scene} active still={still} stir={stir} label={label} onTurn={setTurning} onTap={(x, y) => { const part = scene.current?.pick(x, y); if (part) onPart(part); }} />
      <View pointerEvents="none" style={[styles.edge, styles.above]} />
      <View pointerEvents="none" style={[styles.edge, styles.below]} />
      <Names thing={thing} spots={spots} width={width} height={high} onPart={onPart} />
    </View>
  );
}

/** Where every piece is, once they have come to rest, and as the phone is tipped. */
function useSpots(on: boolean, look: () => Spot[]): readonly Spot[] | null {
  const [spots, setSpots] = useState<readonly Spot[] | null>(null);
  const seen = useRef(false);
  useEffect(() => {
    if (!on) { setSpots(null); return undefined; }
    let every: ReturnType<typeof setInterval> | null = null;
    const again = () => setSpots((before) => { const now = look(); return before && now.every(({ x, y }, i) => Math.hypot(x - before[i]!.x, y - before[i]!.y) < STIRRED) ? before : now; });
    const first = setTimeout(() => { seen.current = true; again(); every = setInterval(again, LOOK_MS); }, seen.current ? RESTED_MS : PARTED_MS);
    return () => { clearTimeout(first); if (every) clearInterval(every); };
  }, [look, on]);
  return spots;
}

/** Names to both sides, each with a hair of gold to its piece. They are also buttons, for whoever cannot aim at a small thing. */
const MARGIN = 14;
const NAME = 92;
function Names({ thing, spots, width, height, onPart }: { thing: Thing; spots: readonly Spot[] | null; width: number; height: number; onPart: (part: string) => void }) {
  const shown = useRef(new Animated.Value(0)).current;
  const on = spots !== null;
  useEffect(() => { Animated.timing(shown, { toValue: on ? 1 : 0, duration: on ? 420 : 140, easing: on ? Easing.bezier(0.16, 1, 0.3, 1) : Easing.in(Easing.quad), useNativeDriver: true }).start(); }, [on, shown]);
  const labels = useMemo(() => (spots ? labelsFor(spots, width, height) : []), [height, spots, width]);
  if (!on) return null;
  return (
    <Animated.View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { opacity: shown }]}>
      <Svg pointerEvents="none" width={width} height={height} style={StyleSheet.absoluteFill}>
        {labels.map((label) => <Path key={label.part} d={hair(label, width)} stroke={ink.gold} strokeOpacity={0.62} strokeWidth={0.9} fill="none" />)}
      </Svg>
      {labels.map(({ part, side, at }) => (
        <Pressable key={part} accessibilityRole="button" accessibilityLabel={shortName(thing, part)} hitSlop={2} onPress={() => { tap(); onPart(part); }} style={[styles.name, side === 'left' ? { left: MARGIN } : { right: MARGIN }, { top: at - 15 }]}>
          <Text numberOfLines={2} maxFontSizeMultiplier={1.15} style={[words.label, styles.said, { textAlign: side }]}>{shortName(thing, part)}</Text>
        </Pressable>
      ))}
    </Animated.View>
  );
}
/** From a name, straight out, and then to the piece, where it ends in a small ring. */
const ELBOW = 14;
const RING = 2.6;
function hair({ side, x, y, at }: Label, width: number): string {
  const [from, out] = side === 'left' ? [MARGIN + NAME, 1] : [width - MARGIN - NAME, -1];
  const turn = from + ELBOW * out;
  const far = Math.max(1, Math.hypot(x - turn, y - at));
  const [endX, endY] = [x - ((x - turn) / far) * RING, y - ((y - at) / far) * RING];
  return `M${from} ${at}H${turn}L${endX.toFixed(1)} ${endY.toFixed(1)}M${(x - RING).toFixed(1)} ${y.toFixed(1)}a${RING} ${RING} 0 1 0 ${RING * 2} 0a${RING} ${RING} 0 1 0 ${-RING * 2} 0`;
}

const styles = StyleSheet.create({
  window: { marginHorizontal: -PAGE },
  edge: { position: 'absolute', left: 0, right: 0 },
  above: { top: 0, height: 30, backgroundImage: 'linear-gradient(180deg, #04060A 0%, rgba(4,6,10,0) 100%)' },
  below: { bottom: 0, height: 52, backgroundImage: 'linear-gradient(0deg, #04060A 0%, rgba(4,6,10,0) 100%)' },
  name: { position: 'absolute', width: NAME, minHeight: 30, justifyContent: 'center' },
  said: { color: ink.title, fontSize: 13, lineHeight: 15 },
});
