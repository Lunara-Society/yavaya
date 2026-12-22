import { useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, PanResponder, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { tap, useStill } from './feel';
import { obsidian, sheen } from './material';
import { leaning } from './senses';

/**
 * A card held between the fingers: it tips towards the thumb, and with the phone itself, and the light runs over it. For the
 * things that are really cards, like the one a seller shows.
 */
const MOST = 13;
const SPRING = { stiffness: 170, damping: 17, mass: 0.8, useNativeDriver: true } as const;
const DEPTH = 900;
/** Tipping the phone tips the card this much of what a thumb does. */
const WITH_PHONE = 0.7;

export function TiltCard({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const still = useStill();
  const lean = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const [size, setSize] = useState({ width: 1, height: 1 });
  const box = useRef(size);
  box.current = size;
  const hands = useMemo(() => {
    const side = (value: number, whole: number) => Math.max(-1, Math.min(1, (value / whole) * 2 - 1));
    const to = (x: number, y: number) => Animated.spring(lean, { toValue: { x, y }, ...SPRING }).start();
    return PanResponder.create({
      onStartShouldSetPanResponder: () => !still,
      onMoveShouldSetPanResponder: (_, g) => !still && Math.abs(g.dx) > 6 && Math.abs(g.dx) > Math.abs(g.dy),
      onPanResponderTerminationRequest: (_, g) => Math.abs(g.dy) > Math.abs(g.dx),
      onPanResponderGrant: (event) => { tap(); to(side(event.nativeEvent.locationX, box.current.width), side(event.nativeEvent.locationY, box.current.height)); },
      onPanResponderMove: (event) => to(side(event.nativeEvent.locationX, box.current.width), side(event.nativeEvent.locationY, box.current.height)),
      onPanResponderRelease: () => to(0, 0),
      onPanResponderTerminate: () => to(0, 0),
    });
  }, [lean, still]);
  const [across, down] = useMemo(() => [Animated.add(lean.x, Animated.multiply(leaning.x, WITH_PHONE)), Animated.add(lean.y, Animated.multiply(leaning.y, WITH_PHONE))] as const, [lean]);
  const turn = (value: Animated.AnimatedAddition, sign: number) => value.interpolate({ inputRange: [-1, 1], outputRange: [`${-MOST * sign}deg`, `${MOST * sign}deg`], extrapolate: 'clamp' });
  return (
    <View {...hands.panHandlers} onLayout={(event) => setSize(event.nativeEvent.layout)}>
      <Animated.View style={[obsidian, styles.card, style, { transform: [{ perspective: DEPTH }, { rotateX: turn(down, -1) }, { rotateY: turn(across, 1) }] }]}>
        <View pointerEvents="none" style={styles.window}>
          <Animated.View style={[sheen, StyleSheet.absoluteFill, { opacity: 1.6, transform: [{ translateX: across.interpolate({ inputRange: [-1, 1], outputRange: [size.width * 0.8, -size.width * 0.8] }) }] }]} />
        </View>
        {children}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: 22, gap: 12, borderRadius: 26 },
  window: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, overflow: 'hidden', borderRadius: 26 },
});
