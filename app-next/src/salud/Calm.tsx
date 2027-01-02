import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { failed } from '../alerts/health';
import type { Gl } from '../engine/kit';
import { createLakeScene, type LakeScene, type Phase } from '../engine/lakeScene';
import { Stage3D } from '../engine/Stage3D';
import { done, tap, tick, useStill } from '../hub/feel';
import { Icon } from '../hub/icons';
import { Choice, Gold, Note, Quiet, styles as kit } from '../hub/kit';
import { ink, smoked, words } from '../hub/material';
import type { ToolProps } from '../hub/registry';
import { H } from '../words/hubs';
import { CALM as W } from '../words/salud';

/** "Un momento de calma": a lake to breathe with. The phone taps softly as each breath turns, so it can be followed with closed eyes. */
const CHOICES = ['1', '3', '5'] as const;
const MINUTE = 60;
const SECOND_MS = 1000;
const WATCH_MS = 120;
const WORDS: Record<Phase, string> = { in: W.in, hold: W.hold, out: W.out };

export function Calm({ onBack, open }: ToolProps) {
  const insets = useSafeAreaInsets();
  const { width: wide, height } = useWindowDimensions();
  const still = useStill();
  const scene = useRef<LakeScene | null>(null);
  const [minutes, setMinutes] = useState<(typeof CHOICES)[number]>('3');
  const [state, setState] = useState<'before' | 'breathing' | 'after'>('before');
  const [phase, setPhase] = useState<Phase | null>(null);
  const seen = useRef(new Animated.Value(0)).current;
  // Keep the running session when Android rebuilds a resized GL surface.
  const began=useRef<number|null>(null);
  const make = useCallback((gl: Gl, width: number, tall: number) => {
    const lake=createLakeScene(gl, width, tall);
    if (began.current!==null) lake.begin((performance.now()-began.current)/SECOND_MS);
    return lake;
  }, []);

  useEffect(() => {
    if (state !== 'breathing') return undefined;
    began.current=performance.now();
    scene.current?.begin();
    const until = Date.now() + Number(minutes) * MINUTE * SECOND_MS;
    let last: Phase | null = null;
    const watch = setInterval(() => {
      const now = scene.current?.now();
      if (now && now.phase !== last) {
        last = now.phase;
        setPhase(now.phase);
        if (now.phase === 'hold') tick(); else tap();
        // A breath is never cut in the middle: the time ends with the breath that was being taken.
        if (now.phase === 'in' && Date.now() > until) { scene.current?.rest(); done(); setState('after'); }
      }
    }, WATCH_MS);
    return () => { clearInterval(watch); began.current=null; scene.current?.rest(); };
  }, [minutes, state]);

  useEffect(() => {
    if (!phase) return;
    seen.setValue(0);
    Animated.timing(seen, { toValue: 1, duration: still ? 0 : 900, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
  }, [phase, seen, still]);

  return (
    <View style={kit.room}>
      <Stage3D make={make} scene={scene} active onFail={(error) => failed(error, 'lake')} style={StyleSheet.absoluteFill} fallback={<View style={styles.water} />} />
      <Pressable accessibilityLabel={W.touch} accessibilityRole="button" style={StyleSheet.absoluteFill}
        onPressIn={(event) => { const { locationX, locationY } = event.nativeEvent; scene.current?.touch(locationX / wide, locationY / height); }} />
      <View style={[kit.bar, { paddingTop: insets.top + 6 }]} pointerEvents="box-none">
        <Pressable accessibilityRole="button" accessibilityLabel={H.back} onPressIn={tap} onPress={onBack} hitSlop={8} style={[smoked, kit.back]}><Icon name="back" tint={ink.title} weight={1.9} /></Pressable>
      </View>
      {state === 'breathing' && phase ? (
        <Animated.Text accessibilityLiveRegion="polite" style={[styles.breath, { top: height * 0.13, opacity: seen, transform: [{ translateY: seen.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] }]}>{WORDS[phase]}</Animated.Text>
      ) : null}
      <View style={kit.grow} pointerEvents="none" />
      {state === 'breathing'
        ? <View style={[styles.low, { paddingBottom: insets.bottom + 20 }]}><Quiet label={W.end} onPress={() => setState('after')} /></View>
        : (
          <View style={[smoked, styles.panel, { paddingBottom: insets.bottom + 18 }]}>
            <Text accessibilityRole="header" style={words.title}>{state === 'before' ? W.title : W.finished}</Text>
            {state === 'after' ? <Note>{W.more}</Note> : null}
            <Choice label={W.how} options={CHOICES.map((value) => ({ value, label: W.minutes(Number(value)) }))} value={minutes} onChange={setMinutes} />
            <Gold label={W.start} onPress={() => { setPhase(null); setState('breathing'); }} />
            {state === 'after' ? <Quiet label={W.talk} icon="phone" onPress={() => open('emergency')} /> : null}
          </View>
        )}
    </View>
  );
}

const styles = StyleSheet.create({
  water: { flex: 1, backgroundColor: '#070B12' },
  breath: { position: 'absolute', left: 0, right: 0, textAlign: 'center', fontFamily: 'serif', fontSize: 34, lineHeight: 42, color: '#F3E2C2' },
  low: { paddingHorizontal: 18 },
  panel: { padding: 20, gap: 16, borderTopLeftRadius: 28, borderTopRightRadius: 28, borderBottomLeftRadius: 0, borderBottomRightRadius: 0 },
});
