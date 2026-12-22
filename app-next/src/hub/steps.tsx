import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { H } from '../words/hubs';
import { clock } from './clock';
import { press, tap } from './feel';
import { Icon } from './icons';
import { styles as kit } from './kit';
import { ink, obsidian, recess, words } from './material';

/** What everything that is done step by step shares: whether it is said out loud, answers of the same weight, and a time that runs. */

/** The time now, told every so often while it matters. */
export function useNow(on: boolean, every = 500): number {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!on) return undefined;
    setNow(Date.now());
    const watch = setInterval(() => setNow(Date.now()), every);
    return () => clearInterval(watch);
  }, [every, on]);
  return now;
}

/** Whether the phone says things out loud. */
export function VoiceKey({ voice, onVoice }: { voice: boolean; onVoice: () => void }) {
  return (
    <Pressable accessibilityRole="switch" accessibilityLabel={H.aloud} accessibilityState={{ checked: voice }} hitSlop={4} onPressIn={tap} onPress={onVoice} style={({ pressed }) => [obsidian, styles.key, pressed && kit.quietDown]}>
      <Icon name="hear" size={24} tint={voice ? ink.gold : ink.soft} weight={1.8} />
      {voice ? null : <View style={styles.muted} />}
    </Pressable>
  );
}

/** Two or three things that can be true. All weigh the same: none is the good one. */
export function Answers({ options }: { options: ReadonlyArray<{ say: string; onPress: () => void }> }) {
  return (
    <View style={styles.answers}>
      {options.map(({ say, onPress }) => (
        <Pressable key={say} accessibilityRole="button" accessibilityLabel={say} onPressIn={press} onPress={onPress} style={({ pressed }) => [obsidian, styles.answer, pressed && kit.quietDown]}>
          <Text style={[styles.answerText, options.length > 2 && styles.three]} maxFontSizeMultiplier={1.4}>{say}</Text>
        </Pressable>
      ))}
    </View>
  );
}

/** A time that is running, whatever the step: how long it has lasted, or how much is left. */
export function Running({ what, label, seconds, part, warn = false, action, onAction }: { what: string; label: string; seconds: number; /** How much of it is left, 0 to 1, when it has an end. */ part?: number; warn?: boolean; action: string; onAction: () => void }) {
  return (
    <View style={[recess, styles.running, warn && styles.warn]} accessibilityRole="timer">
      <View style={kit.grow}>
        <Text style={words.label}>{what}</Text>
        <View style={styles.time}><Text style={words.soft}>{label}</Text><Text style={[styles.clock, warn && { color: ink.ember }]} maxFontSizeMultiplier={1.3}>{clock(seconds)}</Text></View>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={action} hitSlop={8} onPressIn={tap} onPress={onAction} style={({ pressed }) => [styles.small, pressed && kit.quietDown]}><Text style={[words.body, { color: ink.title }]}>{action}</Text></Pressable>
      {part === undefined ? null : <View style={[styles.left, { transform: [{ scaleX: Math.max(0, Math.min(1, part)) }] }]} />}
    </View>
  );
}

const styles = StyleSheet.create({
  key: { width: 46, height: 46, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  muted: { position: 'absolute', width: 30, height: 2, borderRadius: 1, backgroundColor: ink.soft, transform: [{ rotate: '-42deg' }] },
  answers: { flexDirection: 'row', gap: 10 },
  answer: { flex: 1, minHeight: 66, borderRadius: 18, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10, paddingVertical: 10 },
  answerText: { fontSize: 18, lineHeight: 23, fontWeight: '600', color: ink.title, textAlign: 'center' },
  three: { fontSize: 16, lineHeight: 21 },
  running: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12, overflow: 'hidden' },
  warn: { boxShadow: 'inset 0 2px 6px rgba(0,0,0,0.85), inset 0 0 0 1px rgba(240,160,140,0.6)' },
  time: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  clock: { fontSize: 32, lineHeight: 38, fontWeight: '300', color: ink.title, fontVariant: ['tabular-nums'] },
  small: { minHeight: 46, justifyContent: 'center', borderRadius: 14, borderWidth: 1, borderColor: ink.line, paddingHorizontal: 14 },
  left: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 3, backgroundColor: ink.gold, transformOrigin: 'left' },
});
