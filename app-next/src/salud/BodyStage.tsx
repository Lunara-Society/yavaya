import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, PanResponder, StyleSheet, Text, View } from 'react-native';
import { createBodyScene, type BodyScene } from '../engine/bodyScene';
import type { Gl } from '../engine/kit';
import { Stage3D } from '../engine/Stage3D';
import { ZONES } from '../engine/zones';
import { tap } from '../hub/feel';
import { ink, words } from '../hub/material';
import { WorldModel } from '../market/World';
import { H } from '../words/hubs';

/**
 * The glass body: it turns under a finger and answers where it was touched. In the health room it is
 * the way in; on the sheet for the doctor it is where each pain is shown.
 */
const MOVED = 7;
/** The name stands clear of the shoulders: this far out from the place, and this far up. */
const TAG_OUT = 98;
const TAG_LIFT = 44;
const TAG_WIDTH = 104;

type Props = {
  height: number;
  active: boolean;
  still: boolean;
  pains?: Record<number, number>;
  /** The zone being asked about: the body turns to show it and a line leads to its name. */
  zone?: number | null;
  caption?: string;
  onPick?: (zone: number | null) => void;
  onFail?: (error: unknown) => void;
};

export function BodyStage({ height, active, still, pains, zone = null, caption, onPick, onFail }: Props) {
  const scene = useRef<BodyScene | null>(null);
  const [ready, setReady] = useState(false);
  const [stir, setStir] = useState(0);
  const box = useRef({ width: 1, height: 1 });
  const pick = useRef(onPick);
  pick.current = onPick;
  const make = useCallback((gl: Gl, w: number, h: number) => {
    const body = createBodyScene(gl, w, h, { still });
    setReady(true);
    return body;
  }, [still]);

  useEffect(() => {
    scene.current?.setPains(pains ?? {});
    setStir((n) => n + 1);
  }, [pains, ready]);
  useEffect(() => {
    scene.current?.focus(zone);
    setStir((n) => n + 1);
  }, [zone, ready]);

  const hands = useMemo(() => {
    let last = 0;
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > MOVED && Math.abs(g.dx) > Math.abs(g.dy),
      // A thumb going down the page is scrolling, not turning the body.
      onPanResponderTerminationRequest: (_, g) => Math.abs(g.dy) > Math.abs(g.dx),
      onPanResponderGrant: () => { last = 0; },
      onPanResponderMove: (_, g) => {
        if (Math.abs(g.dx) < MOVED) return;
        scene.current?.drag(g.dx - last);
        last = g.dx;
        setStir((n) => n + 1);
      },
      onPanResponderRelease: (event, g) => {
        if (Math.abs(g.dx) > MOVED || Math.abs(g.dy) > MOVED) { scene.current?.release(g.vx * 1000); return; }
        const { locationX, locationY } = event.nativeEvent;
        const found = scene.current?.pick(locationX / box.current.width, locationY / box.current.height) ?? null;
        if (found !== null) tap();
        pick.current?.(found);
      },
      onPanResponderTerminate: () => scene.current?.release(0),
    });
  }, []);

  return (
    <View style={{ height }} onLayout={(event) => { box.current = event.nativeEvent.layout; }}
      accessible accessibilityRole="image" accessibilityLabel={zone === null ? H.turn : ZONES[zone]}>
      <Stage3D make={make} scene={scene} active={active} still={still} stir={stir} onFail={onFail} style={StyleSheet.absoluteFill}
        fallback={<View style={styles.fallback}><WorldModel name="salud" size={Math.min(height, 260)} live={active && !still} /><Text style={words.label}>{H.no3d}</Text></View>} />
      <View style={StyleSheet.absoluteFill} {...hands.panHandlers} />
      {zone !== null && caption && ready ? <Tag scene={scene} zone={zone} text={caption} box={box} active={active} /> : null}
    </View>
  );
}

/** The name of a zone, joined to it by a gold line that follows as the body turns. */
function Tag({ scene, zone, text, box, active }: { scene: { current: BodyScene | null }; zone: number; text: string; box: { current: { width: number; height: number } }; active: boolean }) {
  const at = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const lit = useRef(new Animated.Value(0)).current;
  const [right, setRight] = useState(true);
  useEffect(() => {
    if (!active) return undefined;
    let handle = 0;
    let shown = -1;
    const follow = () => {
      const spot = scene.current?.anchor(zone);
      if (spot) {
        const x = spot.x * box.current.width;
        at.setValue({ x, y: spot.y * box.current.height });
        setRight(x < box.current.width / 2);
        const facing = spot.facing ? 1 : 0.25;
        if (facing !== shown) { shown = facing; Animated.timing(lit, { toValue: facing, duration: 220, useNativeDriver: true }).start(); }
      }
      handle = requestAnimationFrame(follow);
    };
    follow();
    return () => cancelAnimationFrame(handle);
  }, [active, at, box, lit, scene, zone]);
  return (
    <Animated.View pointerEvents="none" style={[styles.tag, { opacity: lit, transform: at.getTranslateTransform() }]}>
      <View style={[styles.lead, right ? styles.leadRight : styles.leadLeft]} />
      <View style={[styles.name, right ? { left: TAG_OUT + 6 } : { right: TAG_OUT + 6, alignItems: 'flex-end' }]}><Text numberOfLines={3} style={[words.body, { color: ink.title, textAlign: right ? 'left' : 'right' }]}>{text}</Text></View>
    </Animated.View>
  );
}

const SLOPE = (Math.atan2(TAG_LIFT, TAG_OUT) * 180) / Math.PI;

const styles = StyleSheet.create({
  fallback: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  tag: { position: 'absolute', left: 0, top: 0, width: 0, height: 0 },
  lead: { position: 'absolute', width: Math.hypot(TAG_OUT, TAG_LIFT), height: 1.5, backgroundColor: ink.gold, top: 0 },
  leadRight: { left: 0, transformOrigin: 'left', transform: [{ rotate: `${-SLOPE}deg` }] },
  leadLeft: { right: 0, transformOrigin: 'right', transform: [{ rotate: `${SLOPE}deg` }] },
  name: { position: 'absolute', top: -TAG_LIFT - 12, width: TAG_WIDTH },
});
