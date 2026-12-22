import { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { tap, useStill } from '../hub/feel';
import { gold, ink, obsidian } from '../hub/material';
import { Hand, Picture } from './Hand';
import type { PictureName } from './pictures';

/** A small stone with a syllable, a word or a picture on it. Right, it is gold; not that one, it goes dim. */
export type TileState = 'plain' | 'right' | 'off' | 'lit';
const SPRING = { tension: 210, friction: 17, useNativeDriver: true } as const;

type Props = { text?: string; picture?: PictureName; label: string; state?: TileState; height?: number; letters?: number; onPress: () => void };
export function Tile({ text, picture, label, state = 'plain', height = 84, letters = 50, onPress }: Props) {
  const still = useStill();
  const down = useRef(new Animated.Value(0)).current;
  const lift = useRef(new Animated.Value(0)).current;
  const raised = state === 'right' || state === 'lit';
  useEffect(() => {
    if (still) lift.setValue(raised ? 1 : 0);
    else Animated.spring(lift, { toValue: raised ? 1 : 0, ...SPRING }).start();
  }, [lift, raised, still]);
  const settle = (toValue: number) => Animated.spring(down, { toValue, ...SPRING }).start();
  const tint = state === 'right' ? ink.onGold : state === 'lit' ? ink.gold : ink.title;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: state === 'right', disabled: state === 'off' }} disabled={state === 'off'}
      onPressIn={() => { tap(); settle(1); }} onPressOut={() => settle(0)} onPress={onPress} style={styles.fill}>
      <Animated.View style={[state === 'right' ? gold : obsidian, styles.tile, { height }, state === 'off' && styles.off, {
        transform: [{ translateY: Animated.add(Animated.multiply(down, 2), Animated.multiply(lift, -3)) }, { scale: down.interpolate({ inputRange: [0, 1], outputRange: [1, 0.97] }) }],
      }]}>
        {picture ? <Picture name={picture} size={height * 0.66} tint={state === 'right' ? ink.onGold : ink.gold} weight={2} /> : <Hand text={text ?? ''} height={letters} tint={tint} weight={0.19} />}
      </Animated.View>
    </Pressable>
  );
}
/** Side by side while they are short, one under the other when they are words. */
export function Tiles({ children, down = false }: { children: React.ReactNode; down?: boolean }) {
  return <View style={down ? styles.column : styles.row}>{children}</View>;
}

const styles = StyleSheet.create({
  fill: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: 58 },
  tile: { borderRadius: 18, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  off: { opacity: 0.32 },
  row: { flexDirection: 'row', gap: 10 },
  column: { gap: 10 },
});
