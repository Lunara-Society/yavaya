import { useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import { PanResponder, StyleSheet, View } from 'react-native';
import type { Gl, Scene3D } from '../engine/kit';
import type { Turnable } from '../engine/orbit';
import { Stage3D } from '../engine/Stage3D';
import { failed } from '../alerts/health';

/**
 * A 3D model that turns under a finger inside a page that scrolls: across turns it, down scrolls the
 * page, and a tap says where. `both` gives it the whole finger, for a model that fills the screen.
 */
const MOVED = 6;
const MS = 1000;

type Props<T extends Scene3D & Turnable> = {
  height: number;
  make: (gl: Gl, width: number, height: number) => T;
  scene: RefObject<T | null>;
  active: boolean;
  still: boolean;
  /** Bumped when something changed, so a phone that asks for stillness draws once more. */
  stir?: number;
  label: string;
  both?: boolean;
  onTap?: (x: number, y: number) => void;
  /** A finger began to turn it, or let it go. */
  onTurn?: (turning: boolean) => void;
  fallback?: ReactNode;
};

export function Turntable<T extends Scene3D & Turnable>({ height, make, scene, active, still, stir = 0, label, both = false, onTap, onTurn, fallback }: Props<T>) {
  const [moved, setMoved] = useState(0);
  const box = useRef({ width: 1, height: 1 });
  const tapped = useRef(onTap);
  tapped.current = onTap;
  const turned = useRef(onTurn);
  turned.current = onTurn;
  const hands = useMemo(() => {
    const last = { x: 0, y: 0 };
    const across = (dx: number, dy: number) => Math.abs(dx) > MOVED && (both || Math.abs(dx) > Math.abs(dy));
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, g) => across(g.dx, g.dy) || (both && Math.abs(g.dy) > MOVED),
      onPanResponderTerminationRequest: (_, g) => !both && Math.abs(g.dy) > Math.abs(g.dx),
      onPanResponderGrant: () => { last.x = 0; last.y = 0; },
      onPanResponderMove: (_, g) => {
        if (Math.abs(g.dx) < MOVED && Math.abs(g.dy) < MOVED) return;
        if (last.x === 0 && last.y === 0) turned.current?.(true);
        scene.current?.drag(g.dx - last.x, both ? g.dy - last.y : (g.dy - last.y) * 0.4);
        last.x = g.dx;
        last.y = g.dy;
        setMoved((n) => n + 1);
      },
      onPanResponderRelease: (event, g) => {
        if (Math.abs(g.dx) > MOVED || Math.abs(g.dy) > MOVED) { scene.current?.release(g.vx * MS); turned.current?.(false); return; }
        const { locationX, locationY } = event.nativeEvent;
        tapped.current?.(locationX / box.current.width, locationY / box.current.height);
      },
      onPanResponderTerminate: () => { scene.current?.release(0); turned.current?.(false); },
    });
  }, [both, scene]);
  return (
    <View style={{ height }} onLayout={(event) => { box.current = event.nativeEvent.layout; }} accessible accessibilityRole="image" accessibilityLabel={label}>
      <Stage3D make={make} scene={scene} active={active} still={still} stir={stir + (still ? moved : 0)} onFail={(error) => failed(error, 'scene')} style={StyleSheet.absoluteFill} fallback={fallback} />
      <View style={StyleSheet.absoluteFill} {...hands.panHandlers} />
    </View>
  );
}
