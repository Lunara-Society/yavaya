import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, PanResponder, Pressable, StyleSheet, Text, View, useWindowDimensions, type LayoutChangeEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { failed } from '../alerts/health';
import { createCandleScene, type CandleScene } from '../engine/candleScene';
import { Stage3D } from '../engine/Stage3D';
import { done, tap, tick } from '../hub/feel';
import { Icon } from '../hub/icons';
import { Choice, Field, Gold, Note, Quiet, styles as kit } from '../hub/kit';
import { ink, smoked, words } from '../hub/material';
import { share } from '../hub/outside';
import type { ToolProps } from '../hub/registry';
import { useScene } from '../hub/useScene';
import { useLocal } from '../local/store';
import { H } from '../words/hubs';
import { CANDLE as W } from '../words/moments';
import { burning, keep, lastOut, leftOf, timeLeft, type Lit } from './candleFacts';

/** "Una vela por alguien": lit by holding a finger on the wick, and it burns for a real day, whether the app is open or not. */
const HOLD_MS = 1500;
const BEAT_MS = 50;
const TICK_EVERY = 5;
const LOOK_AGAIN_MS = 20_000;
/** How near the wick a finger has to be, as a share of the view's width. */
const NEAR = 0.24;
const NEW = 'new';
/** The candle keeps its size while the words under it change: the part of the screen it takes. */
const STAGE = 0.72;

export function Candle({ onBack, with: start }: ToolProps) {
  const insets = useSafeAreaInsets();
  const { height: tall } = useWindowDimensions();
  const [candles, setCandles] = useLocal<Lit[]>('velas', []);
  const [now, setNow] = useState(() => Date.now());
  const alight = burning(candles, now);
  const [chosen, setChosen] = useState<string>(() => burning(candles, Date.now())[0]?.id ?? NEW);
  const candle = alight.find((item) => item.id === chosen) ?? null;
  const [who, setWho] = useState(start ?? '');
  const [holding, setHolding] = useState(false);
  const { scene, make } = useScene(createCandleScene, (stage) => { stage.setLit(candle !== null); stage.setLeft(candle ? leftOf(candle, now) : 1); }, [candle, now]);

  useEffect(() => {
    const look = setInterval(() => setNow(Date.now()), LOOK_AGAIN_MS);
    return () => clearInterval(look);
  }, []);

  const light = useCallback(() => {
    const next: Lit = { id: Date.now().toString(36), who: who.trim(), at: Date.now() };
    done();
    scene.current?.setWarm(0);
    setHolding(false);
    setNow(next.at);
    setCandles((before) => [next, ...keep(before, next.at)]);
    setChosen(next.id);
    setWho('');
  }, [scene, setCandles, who]);

  const over = lastOut(candles, now);
  return (
    <View style={kit.room}>
      <View style={{ height: Math.round(tall * STAGE) }}>
        <Stage3D make={make} scene={scene} active onFail={(error) => failed(error, 'candle')} style={StyleSheet.absoluteFill} fallback={<View style={styles.dark} />} />
        <Wick scene={scene} lit={candle !== null} light={light} holding={holding} setHolding={setHolding} />
        <View style={[kit.bar, { paddingTop: insets.top + 6 }]} pointerEvents="box-none">
          <Pressable accessibilityRole="button" accessibilityLabel={H.back} onPressIn={tap} onPress={onBack} hitSlop={8} style={[smoked, kit.back]}><Icon name="back" tint={ink.title} weight={1.9} /></Pressable>
        </View>
        <View pointerEvents="none" style={[styles.said, { top: insets.top + 70 }]}>
          {candle ? null : <Text accessibilityLiveRegion="polite" style={styles.hint}>{holding ? W.holding : W.hold}</Text>}
        </View>
      </View>
      <KeyboardAvoidingView behavior="padding" style={styles.low} pointerEvents="box-none">
      <View style={[smoked, styles.panel, { paddingBottom: insets.bottom + 16 }]}>
        {candle ? (
          <>
            <Text accessibilityRole="header" style={words.title}>{candle.who ? W.lit(candle.who) : W.litNobody}</Text>
            <Text style={words.soft}>{W.left(timeLeft(candle, now).hours, timeLeft(candle, now).minutes)}. {W.move}.</Text>
          </>
        ) : (
          <>
            <Text accessibilityRole="header" style={words.title}>{W.title}</Text>
            {over && alight.length === 0 ? <Note>{W.over(over.who || W.nobody, new Date(over.at).toLocaleDateString('es-NI', { weekday: 'long' }))}</Note> : null}
            <Field label={W.who} value={who} placeholder={W.whoPlaceholder} maxLength={40} onChangeText={setWho} />
          </>
        )}
        {alight.length > 1 || (alight.length > 0 && !candle) ? <Choice label={W.others} options={alight.map((item) => ({ value: item.id, label: item.who || W.nobody }))} value={candle?.id ?? null} onChange={setChosen} /> : null}
        {candle ? (
          <View style={kit.pair}>
            <View style={kit.grow}><Quiet label={W.again} onPress={() => setChosen(NEW)} /></View>
            <View style={kit.grow}><Quiet label={W.tell} icon="share" onPress={() => void share(W.words(candle.who || W.nobody))} /></View>
          </View>
        ) : <Gold label={W.light} icon="candle" onPress={light} />}
        {candle ? null : <Text style={words.label}>{W.line}</Text>}
      </View>
      </KeyboardAvoidingView>
    </View>
  );
}

/** The finger on the wick, and afterwards the finger near the flame. */
function Wick({ scene, lit, light, holding, setHolding }: { scene: React.RefObject<CandleScene | null>; lit: boolean; light: () => void; holding: boolean; setHolding: (holding: boolean) => void }) {
  const size = useRef({ width: 1, height: 1 });
  const now = useRef({ lit, light });
  now.current = { lit, light };

  useEffect(() => {
    if (!holding) return undefined;
    let beats = 0;
    const warm = setInterval(() => {
      beats += 1;
      const part = (beats * BEAT_MS) / HOLD_MS;
      scene.current?.setWarm(Math.min(1, part));
      if (beats % TICK_EVERY === 0) tick();
      if (part >= 1) { clearInterval(warm); now.current.light(); }
    }, BEAT_MS);
    return () => { clearInterval(warm); scene.current?.setWarm(0); };
  }, [holding, scene]);

  const hands = useMemo(() => {
    const place = (x: number, y: number) => ({ x: x / size.current.width, y: y / size.current.height });
    const touch = (x: number, y: number) => {
      const at = place(x, y);
      if (now.current.lit) return scene.current?.setAir(at);
      const wick = scene.current?.wick();
      const wide = size.current.height / size.current.width;
      setHolding(Boolean(wick && Math.hypot(at.x - wick.x, (at.y - wick.y) * wide) < NEAR));
    };
    const leave = () => { scene.current?.setAir(null); setHolding(false); };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderGrant: (event) => touch(event.nativeEvent.locationX, event.nativeEvent.locationY),
      onPanResponderMove: (event) => touch(event.nativeEvent.locationX, event.nativeEvent.locationY),
      onPanResponderRelease: leave,
      onPanResponderTerminate: leave,
    });
  }, [scene, setHolding]);

  const measured = (event: LayoutChangeEvent) => { size.current = { width: event.nativeEvent.layout.width, height: event.nativeEvent.layout.height }; };
  return <View {...hands.panHandlers} onLayout={measured} accessible accessibilityLabel={W.scene} style={StyleSheet.absoluteFill} />;
}

const styles = StyleSheet.create({
  dark: { flex: 1, backgroundColor: '#06070A' },
  said: { position: 'absolute', left: 24, right: 24 },
  hint: { textAlign: 'center', fontFamily: 'serif', fontSize: 21, lineHeight: 28, color: '#F3E2C2' },
  low: { position: 'absolute', left: 0, right: 0, bottom: 0, top: 0, justifyContent: 'flex-end' },
  panel: { padding: 20, gap: 14, borderTopLeftRadius: 28, borderTopRightRadius: 28, borderBottomLeftRadius: 0, borderBottomRightRadius: 0 },
});
