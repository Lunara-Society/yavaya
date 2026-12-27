import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { tap, useStill } from '../hub/feel';
import { Icon } from '../hub/icons';
import { gold, ink, recess } from '../hub/material';
import { canHear } from '../hub/senses';
import { ASK } from '../words/ask';
import { H } from '../words/hubs';
import { speakFirst } from './aloud';

/**
 * The question on the home. Between one time and the next that it asks, it shows something people can say.
 * On smaller screens keep a single, stable question. A suggestion opens as editable text.
 */
const STAY_MS = 3400;
const FADE_MS = 420;
const LINES: readonly string[] = ASK.examples.flatMap(({ said }) => [ASK.title, said]);

export function AskLine({ onPress, short = false }: { onPress: (suggestion?: string) => void; short?: boolean }) {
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
    <View style={[recess, styles.line, short && styles.short]}>
      <Pressable accessibilityRole="button" accessibilityLabel={line} onPressIn={tap} onPress={() => onPress(line === ASK.title ? undefined : line)} style={({ pressed }) => [styles.ask, styles.grow, short && styles.askShort, pressed && styles.down]}>
        <Icon name="search" size={19} tint={ink.gold} weight={1.9} />
        <Animated.View style={[styles.grow, { opacity: shown }]}><Text numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.2} style={[styles.text, short && styles.small, line === ASK.title && styles.asked]}>{line}</Text></Animated.View>
      </Pressable>
      {canHear() ? (
        <Pressable accessibilityRole="button" accessibilityLabel={H.speak} hitSlop={4} onPressIn={tap} onPress={() => { speakFirst(); onPress(); }} style={({ pressed }) => [gold, styles.mic, pressed && styles.down]}><Icon name="mic" size={19} tint={ink.onGold} weight={2} /></Pressable>
      ) : null}
      {canHear() || short ? null : <View pointerEvents="none" style={styles.end}><Icon name="next" size={17} tint={ink.soft} /></View>}
    </View>
  );
}

const styles = StyleSheet.create({
  line: { height: 48, flexDirection: 'row', alignItems: 'center', paddingRight: 6, borderRadius: 24 },
  short: { height: 46, paddingRight: 5 },
  ask: { height: 48, flexDirection: 'row', alignItems: 'center', gap: 11, paddingLeft: 16, paddingRight: 8 },
  askShort: { height: 44, gap: 6, paddingLeft: 11, paddingRight: 7 },
  mic: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  small: { fontSize: 14.5 },
  down: { opacity: 0.75 },
  grow: { flex: 1 },
  text: { fontSize: 16, color: ink.soft },
  asked: { color: ink.title, fontWeight: '600' },
  end: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
});
