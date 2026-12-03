import { forwardRef, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { spring } from '../design/tokens';
import { cue } from '../motion/cues';
import { GLASS, GOLD, SIZE, alpha, glow } from './ui';

const PRESS_SCALE = 0.035;
const LIT_EDGE_ALPHA = 0.85;
const RIM_INSET = 1;
const RIM_HEIGHT = 1;
const RIM_SIDE = 0.12;

type GlassProps = {
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Selected or featured: a gold (or accent) edge and a glow. */
  lit?: boolean;
  accent?: string;
  radius?: number;
  strong?: boolean;
  onPress?: () => void;
  accessibilityLabel?: string;
  accessibilityHint?: string;
};

/**
 * Glass, as the references draw it: a dark translucent body, a thin gold edge,
 * a lit rim along the top, and a glow when it is the lit one. Plain views, so
 * a grid or a list can hold many without a GPU canvas each. Pressable glass
 * sinks slightly under the finger and answers with a tap cue.
 */
export const Glass = forwardRef<View, GlassProps>(function Glass({ children, style, lit = false, accent, radius = SIZE.radius, strong = false, onPress, accessibilityLabel, accessibilityHint }, ref) {
  const pressed = useSharedValue(0);
  const press = useAnimatedStyle(() => ({ transform: [{ scale: 1 - pressed.value * PRESS_SCALE }] }));
  const lead = accent ?? GOLD.mid;
  const body = (
    <Animated.View
      ref={ref as never}
      collapsable={false}
      style={[
        {
          borderRadius: radius,
          borderWidth: 1,
          borderColor: lit ? alpha(lead, LIT_EDGE_ALPHA) : GLASS.edge,
          backgroundColor: strong ? GLASS.fillStrong : GLASS.fill,
          boxShadow: lit ? glow(lead) : undefined,
          overflow: 'hidden',
        },
        onPress ? press : null,
        style,
      ]}
    >
      <View pointerEvents="none" style={[styles.rim, { left: radius * RIM_SIDE + RIM_INSET, right: radius * RIM_SIDE + RIM_INSET }]} />
      {children}
    </Animated.View>
  );
  if (!onPress) return body;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      onPressIn={() => (pressed.value = withSpring(1, spring.snappy))}
      onPressOut={() => (pressed.value = withSpring(0, spring.smooth))}
      onPress={() => {
        cue('tap');
        onPress();
      }}
    >
      {body}
    </Pressable>
  );
});

const styles = StyleSheet.create({
  rim: { position: 'absolute', top: RIM_INSET, height: RIM_HEIGHT, backgroundColor: GLASS.rim },
});
