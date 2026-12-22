import { CameraView, useCameraPermissions, useMicrophonePermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Linking, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { count, failed } from '../alerts/health';
import { useBack } from '../hub/back';
import { press, tap, useStill, wrong } from '../hub/feel';
import { Icon, type IconName } from '../hub/icons';
import { Gold, styles as kit } from '../hub/kit';
import { gold, ink, smoked, words } from '../hub/material';
import { FILM as W } from '../words/film';
import { H } from '../words/hubs';
import { clockOf, GUIDED, LEAST_SECONDS, MOST_SECONDS, SHOTS, shotAt, STARTS } from './filmFacts';

/**
 * The camera with somebody beside you saying what to show. Each shot is told as it is due, four gold corners
 * say how much of the view the product should fill, and the hand feels when to move on, because the eyes
 * are on what is being filmed.
 */
const LOOK_MS = 100;
const MS = 1000;
const QUALITY = { size: '720p', bits: 4_000_000 } as const;

export function Director({ onBack, onFilm, problem }: { onBack: () => void; onFilm: (uri: string) => void; problem: string | null }) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const still = useStill();
  const [sees, askToSee] = useCameraPermissions();
  const [hears, askToHear] = useMicrophonePermissions();
  const [facing, setFacing] = useState<'back' | 'front'>('back');
  const [torch, setTorch] = useState(false);
  const [ready, setReady] = useState(false);
  const [seconds, setSeconds] = useState<number | null>(null);
  const [said, setSaid] = useState<string | null>(problem);
  const camera = useRef<CameraView>(null);
  const began = useRef(0);
  /** Going back while it films stops the camera, and what it had filmed is not offered. */
  const left = useRef(false);
  const leave = () => { left.current = true; camera.current?.stopRecording(); onBack(); };
  useBack(leave);
  const filming = seconds !== null;
  const shot = filming ? shotAt(seconds) : 0;

  useEffect(() => {
    // Both are asked for at once, on arriving: nobody should meet a question in the middle of a shot.
    const ask = async () => { if (sees && !sees.granted && sees.canAskAgain) await askToSee(); if (hears && !hears.granted && hears.canAskAgain) await askToHear(); };
    void ask();
  }, [askToHear, askToSee, hears, sees]);
  useEffect(() => { if (filming && shot !== 0) press(); }, [filming, shot]);
  useEffect(() => {
    if (!filming) return undefined;
    const watch = setInterval(() => setSeconds((Date.now() - began.current) / MS), LOOK_MS);
    return () => clearInterval(watch);
  }, [filming]);

  const start = useCallback(async () => {
    if (!camera.current || !ready) return;
    setSaid(null);
    press();
    count('film.start');
    began.current = Date.now();
    setSeconds(0);
    try {
      const made = await camera.current.recordAsync({ maxDuration: MOST_SECONDS });
      const lasted = (Date.now() - began.current) / MS;
      if (left.current) return undefined;
      setSeconds(null);
      setTorch(false);
      if (!made) return setSaid(W.lost);
      if (lasted < LEAST_SECONDS) { wrong(); return setSaid(W.short); }
      return onFilm(made.uri);
    } catch (error) {
      if (left.current) return undefined;
      failed(error, 'film-record');
      setSeconds(null);
      return setSaid(W.lost);
    }
  }, [onFilm, ready]);
  const pick = async () => {
    const chosen = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['videos'], quality: 1 }).catch(() => null);
    const uri = chosen && !chosen.canceled ? chosen.assets[0]?.uri : null;
    if (uri) onFilm(uri);
  };

  const telling = filming ? (shot === null ? { say: W.after, how: '' } : W.shots[shot]!) : { say: W.first, how: W.firstHow };
  return (
    <View style={kit.room}>
      {sees?.granted ? (
        <CameraView ref={camera} style={StyleSheet.absoluteFill} mode="video" facing={facing} enableTorch={torch} mute={!hears?.granted} videoQuality={QUALITY.size} videoBitrate={QUALITY.bits} onCameraReady={() => setReady(true)} accessibilityLabel={W.scene} />
      ) : null}
      <View pointerEvents="none" style={styles.top} />
      <View pointerEvents="none" style={styles.bottom} />
      {sees?.granted ? <Corners width={width} height={height} still={still} at={shot === null ? null : shot} /> : null}
      <View style={[kit.bar, { paddingTop: insets.top + 6 }]}>
        <Round icon="back" label={H.back} onPress={leave} />
        <View style={kit.grow} />
        {filming ? <View style={[smoked, styles.clock]}><Text style={styles.time}>{clockOf(seconds)}</Text></View> : <Round icon="bolt" label={W.torch} on={torch} onPress={() => setTorch((on) => !on)} />}
      </View>
      {sees && !sees.granted ? (
        <View style={styles.asking}>
          <Text style={[words.body, styles.center]}>{W.noCamera}</Text>
          <Gold label={sees.canAskAgain ? W.allow : W.settings} icon="camera" onPress={() => void (sees.canAskAgain ? askToSee() : Linking.openSettings())} />
        </View>
      ) : null}
      <View style={kit.grow} pointerEvents="none" />
      <View style={[styles.low, { paddingBottom: insets.bottom + 18 }]}>
        <Telling key={telling.say} say={telling.say} how={telling.how} still={still} />
        {said ? <Text accessibilityLiveRegion="polite" style={[words.body, styles.center, styles.warn]}>{said}</Text> : null}
        {sees?.granted && hears && !hears.granted ? <Text style={[words.label, styles.center]}>{W.noVoice}</Text> : null}
        <Ribbon filming={filming} />
        <View style={styles.row}>
          <Round icon="film" label={W.have} under={W.haveShort} hidden={filming} onPress={() => void pick()} />
          <Trigger filming={filming} able={Boolean(sees?.granted && ready)} onPress={() => (filming ? camera.current?.stopRecording() : void start())} />
          <Round icon="swap" label={W.turn} under={W.turnShort} hidden={filming} onPress={() => { setReady(false); setFacing((side) => (side === 'back' ? 'front' : 'back')); }} />
        </View>
      </View>
    </View>
  );
}

/** What to show now, in words large enough to be read out of the corner of an eye. */
function Telling({ say, how, still }: { say: string; how: string; still: boolean }) {
  const rise = useRef(new Animated.Value(still ? 1 : 0)).current;
  useEffect(() => { Animated.timing(rise, { toValue: 1, duration: still ? 0 : 380, easing: Easing.bezier(0.16, 1, 0.3, 1), useNativeDriver: true }).start(); }, [rise, still]);
  return (
    <Animated.View accessible accessibilityLiveRegion="assertive" style={{ gap: 4, opacity: rise, transform: [{ translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }] }}>
      <Text style={styles.say}>{say}</Text>
      {how ? <Text style={[words.body, styles.center, styles.how]}>{how}</Text> : null}
    </Animated.View>
  );
}

/** Three lengths of gold, one for each shot, filling as it is made. */
function Ribbon({ filming }: { filming: boolean }) {
  const clock = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    clock.setValue(0);
    if (filming) Animated.timing(clock, { toValue: GUIDED, duration: GUIDED * MS, easing: Easing.linear, useNativeDriver: true }).start();
    return () => clock.stopAnimation();
  }, [clock, filming]);
  return (
    <View style={styles.ribbon} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {SHOTS.map((shot, i) => (
        <View key={STARTS[i]} style={[styles.length, { flex: shot.seconds }]}>
          <Animated.View style={[gold, styles.fill, { transform: [{ scaleX: clock.interpolate({ inputRange: [STARTS[i]!, STARTS[i]! + shot.seconds], outputRange: [0, 1], extrapolate: 'clamp' }) }] }]} />
        </View>
      ))}
    </View>
  );
}

/** Four corners that open and close around what should be in the view. When the shot is free, they leave. */
function Corners({ width, height, at, still }: { width: number; height: number; at: number | null; still: boolean }) {
  const frame = at === null ? null : SHOTS[at]!.frame;
  const wide = useRef(new Animated.Value(0.66)).current;
  const tall = useRef(new Animated.Value(0.4)).current;
  const seen = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    const go = (value: Animated.Value, toValue: number) => Animated.timing(value, { toValue, duration: still ? 0 : 620, easing: Easing.bezier(0.3, 0, 0.15, 1), useNativeDriver: true });
    const moves = frame ? [go(wide, frame.wide), go(tall, frame.tall), go(seen, 1)] : [go(wide, 1), go(tall, 0.8), go(seen, 0)];
    Animated.parallel(moves).start();
  }, [frame, seen, still, tall, wide]);
  return (
    <Animated.View pointerEvents="none" style={[styles.middle, { left: width / 2, top: height * EYE, opacity: seen }]}>
      {([[-1, -1], [1, -1], [-1, 1], [1, 1]] as const).map(([x, y]) => (
        <Animated.View key={`${x}${y}`} style={[styles.corner, x < 0 ? styles.leftEdge : styles.rightEdge, y < 0 ? styles.topEdge : styles.bottomEdge, {
          transform: [{ translateX: Animated.multiply(wide, (x * width) / 2) }, { translateY: Animated.multiply(tall, (y * height * REACH) / 2) }],
        }]} />
      ))}
    </Animated.View>
  );
}

/** Gold to begin; while it films, the square everybody knows to stop. */
function Trigger({ filming, able, onPress }: { filming: boolean; able: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={filming ? W.stop : W.start} accessibilityState={{ disabled: !able }} disabled={!able} onPress={onPress} style={({ pressed }) => [styles.trigger, pressed && styles.down, !able && kit.dim]}>
      <View style={[gold, filming ? styles.square : styles.disc]} />
    </Pressable>
  );
}

/** A sign on smoked glass, with its name under it where there is room: not everybody reads drawings. */
function Round({ icon, label, under, onPress, on = false, hidden = false }: { icon: IconName; label: string; under?: string; onPress: () => void; on?: boolean; hidden?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: on }} accessibilityElementsHidden={hidden} importantForAccessibility={hidden ? 'no-hide-descendants' : 'auto'} disabled={hidden} onPressIn={tap} onPress={onPress} hitSlop={8} style={[under ? styles.named : null, hidden && styles.gone]}>
      <View style={[smoked, kit.back]}><Icon name={icon} tint={on ? ink.gold : ink.title} weight={1.9} /></View>
      {under ? <Text numberOfLines={1} style={styles.under}>{under}</Text> : null}
    </Pressable>
  );
}

/** The corners' middle, a little over the middle of the view: the words are underneath. */
const EYE = 0.42;
/** `tall` is a share of what is left between the bar and the words. */
const REACH = 0.72;
const ARM = 38;
const DISC = 62;
const styles = StyleSheet.create({
  top: { position: 'absolute', top: 0, left: 0, right: 0, height: 150, backgroundImage: 'linear-gradient(180deg, rgba(3,5,9,0.72) 0%, rgba(3,5,9,0) 100%)' },
  bottom: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 400, backgroundImage: 'linear-gradient(0deg, rgba(3,5,9,0.94) 0%, rgba(3,5,9,0.78) 46%, rgba(3,5,9,0) 100%)' },
  clock: { minHeight: 46, paddingHorizontal: 16, borderRadius: 15, justifyContent: 'center' },
  time: { fontSize: 18, lineHeight: 24, fontWeight: '600', color: ink.title, fontVariant: ['tabular-nums'] },
  asking: { position: 'absolute', left: 28, right: 28, top: '32%', gap: 16 },
  center: { textAlign: 'center' },
  low: { paddingHorizontal: 22, gap: 16 },
  say: { fontFamily: 'serif', fontSize: 30, lineHeight: 37, textAlign: 'center', color: '#F7EBD3' },
  how: { color: '#E3DCCD' },
  warn: { color: '#FFC79A' },
  ribbon: { flexDirection: 'row', gap: 6 },
  length: { height: 5, borderRadius: 3, overflow: 'hidden', backgroundColor: 'rgba(240,226,196,0.24)' },
  fill: { flex: 1, borderRadius: 3, transformOrigin: 'left' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  named: { width: 96, alignItems: 'center', gap: 6 },
  under: { fontSize: 13, lineHeight: 17, color: '#E3DCCD' },
  gone: { opacity: 0 },
  trigger: { width: 86, height: 86, borderRadius: 43, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: 'rgba(247,235,211,0.85)', backgroundColor: 'rgba(4,6,10,0.45)' },
  disc: { width: DISC, height: DISC, borderRadius: DISC / 2 },
  square: { width: 34, height: 34, borderRadius: 9 },
  down: { transform: [{ scale: 0.95 }] },
  middle: { position: 'absolute', width: 0, height: 0 },
  corner: { position: 'absolute', width: ARM, height: ARM, borderColor: '#F1D9A8' },
  leftEdge: { left: 0, borderLeftWidth: 3 },
  rightEdge: { right: 0, borderRightWidth: 3 },
  topEdge: { top: 0, borderTopWidth: 3 },
  bottomEdge: { bottom: 0, borderBottomWidth: 3 },
});
