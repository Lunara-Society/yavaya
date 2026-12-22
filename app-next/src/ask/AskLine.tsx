import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { tap, useStill } from '../hub/feel';
import { Icon } from '../hub/icons';
import { ink, recess } from '../hub/material';
import { ASK } from '../words/ask';

/**
 * The question on the home. Between one time and the next that it asks, it shows something people can say.
 * `short` is for small phones, where it stands beside Roxi instead of above her: only the question.
 */
const STAY_MS = 3400;
const FADE_MS = 420;
const LINES: readonly string[] = ASK.examples.flatMap(({ said }) => [ASK.title, `«${said}»`]);

export function AskLine({ onPress, short = false }: { onPress: () => void; short?: boolean }) {
  const calm = useStill();
  const still = calm || short;
  const [at, setAt] = useState(0);
  const shown = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (still) return undefined;
    const fade = (toValue: number) => Animated.timing(shown, { toValue, duration: FADE_MS, useNativeDriver: true });
    const timer = setInterval(() => fade(0).start(({ finished }) => {
      if (!finished) return;
      setAt((n) => (n + 1) % LINES.length);
      fade(1).start();
    }), STAY_MS);
    return () => { clearInterval(timer); shown.setValue(1); };
  }, [shown, still]);
  const line = LINES[still ? 0 : at]!;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={ASK.title} onPressIn={tap} onPress={onPress} style={({ pressed }) => [recess, styles.line, short && styles.short, pressed && styles.down]}>
      <Icon name="search" size={19} tint={ink.gold} weight={1.9} />
      <Animated.View style={[!short && styles.grow, { opacity: shown }]}><Text numberOfLines={1} maxFontSizeMultiplier={1.2} style={[styles.text, short && styles.small, line === ASK.title && styles.asked]}>{line}</Text></Animated.View>
      {short ? null : <View style={styles.end}><Icon name="next" size={17} tint={ink.soft} /></View>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  line: { height: 48, flexDirection: 'row', alignItems: 'center', gap: 11, paddingLeft: 16, paddingRight: 8, borderRadius: 24 },
  short: { gap: 7, paddingLeft: 12, paddingRight: 14 },
  small: { fontSize: 14.5 },
  down: { opacity: 0.75 },
  grow: { flex: 1 },
  text: { fontSize: 16, color: ink.soft },
  asked: { color: ink.title, fontWeight: '600' },
  end: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
});
