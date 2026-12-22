import { useEffect, useRef, type ReactNode } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { ink, words } from './material';

/**
 * Words that stay on a place inside a 3D scene while it turns: `where` says where it is now, 0 to 1 across
 * and down, or null when it is out of sight. `size`, when it says one, makes them larger as they come closer.
 */
export function Follow({ where, width, height, active, children }: { where: () => { x: number; y: number; size?: number } | null; width: number; height: number; active: boolean; children: ReactNode }) {
  const at = useRef(new Animated.ValueXY({ x: -1000, y: -1000 })).current;
  const near = useRef(new Animated.Value(1)).current;
  const place = useRef(where);
  place.current = where;
  useEffect(() => {
    if (!active) return undefined;
    let handle = 0;
    const follow = () => {
      const spot = place.current();
      at.setValue(spot ? { x: spot.x * width, y: spot.y * height } : { x: -1000, y: -1000 });
      if (spot?.size !== undefined) near.setValue(spot.size);
      handle = requestAnimationFrame(follow);
    };
    follow();
    return () => cancelAnimationFrame(handle);
  }, [active, at, height, near, width]);
  return <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: 0, height: 0, transform: [...at.getTranslateTransform(), { scale: near }] }}>{children}</Animated.View>;
}

/** What something in a scene is and what it is worth, beside it, on the side that is free. */
export const Tag = ({ side, label, amount, golden = false }: { side: 'left' | 'right'; label: string; amount?: string; golden?: boolean }) => (
  <View style={[styles.tag, side === 'left' ? styles.left : styles.right]}>
    <Text numberOfLines={1} style={[words.label, side === 'left' && styles.end, golden && { color: ink.gold }]}>{label}</Text>
    {amount ? <Text numberOfLines={1} style={[styles.amount, side === 'left' && styles.end]}>{amount}</Text> : null}
  </View>
);

const styles = StyleSheet.create({
  tag: { position: 'absolute', top: -22, width: 130 },
  left: { right: 12 },
  right: { left: 12 },
  end: { textAlign: 'right' },
  amount: { fontSize: 20, lineHeight: 25, color: ink.title, fontVariant: ['tabular-nums'] },
});
