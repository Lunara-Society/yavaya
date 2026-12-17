import { useEventListener } from 'expo';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect, useReducer, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, AppState, BackHandler, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { color, space, type } from '../design/tokens';
import { S } from '../strings';
import { changeFilm, shouldPlay } from './playback';

const FILM = require('../../assets/districts/mercadito-v2.mp4');
const POSTER = require('../../assets/districts/mercadito.jpg');
const labels = {
  poster: S.marketStart, playing: S.marketPause, paused: S.marketResume,
  finished: S.marketReplay, error: S.playbackError,
};

type Props = { autoStart: boolean; browsing: boolean; sound: boolean; toggleSound: () => void; close: () => void; browse: () => void };
export function Mercadito({ autoStart, browsing, sound, toggleSound, close, browse }: Props) {
  const [film, send] = useReducer(changeFilm, 'poster');
  const [foreground, setForeground] = useState(AppState.currentState === 'active');
  const [options, setOptions] = useState(false);
  const [reduced, setReduced] = useState(true);
  const [landing, setLanding] = useState(false);
  const drift = useRef(new Animated.Value(0)).current;
  const [side, setSide] = useState(0);
  const [ready, setReady] = useState(false);
  const player = useVideoPlayer(FILM, p => {
    p.muted = true;
    p.loop = false;
    p.audioMixingMode = 'mixWithOthers';
    p.timeUpdateEventInterval = .08;
  });
  const visible = film === 'playing' || film === 'paused';
  const running = shouldPlay(film, foreground, browsing);

  useEventListener(player, 'statusChange', ({ status }) => {
    if (status === 'error') send('error');
  });
  useEventListener(player, 'playToEnd', () => send('ended'));
  useEventListener(player, 'timeUpdate', ({ currentTime }) => {
    // The last half second of the original master fades to black. Hold the bag over it.
    if (player.duration > 1 && currentTime >= player.duration - .78) setLanding(true);
    else if (currentTime < 1) setLanding(false);
  });

  useEffect(() => {
    let active = true;
    if (player.status === 'error') send('error');
    const app = AppState.addEventListener('change', s => setForeground(s === 'active'));
    const motion = AccessibilityInfo.addEventListener('reduceMotionChanged', reduced => {
      setReduced(reduced);
      if (reduced) { active = false; send('pause'); }
    });
    if (autoStart) {
      void AccessibilityInfo.isReduceMotionEnabled().then(reduced => {
        if (active) setReduced(reduced);
        if (active && !reduced) send('autoplay');
      }).catch(() => undefined);
    }
    return () => { active = false; app.remove(); motion.remove(); };
  }, [player, autoStart]);

  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      if (options) setOptions(false);
      else close();
      return true;
    });
    return () => back.remove();
  }, [close, options]);

  useEffect(() => {
    if (visible || reduced || !foreground || browsing) { drift.setValue(0); return; }
    const to = (toValue: number) => Animated.timing(drift, {
      toValue, duration: 2450, easing: Easing.inOut(Easing.sin), useNativeDriver: true, isInteraction: false,
    });
    const loop = Animated.loop(Animated.sequence([to(-5), to(0)]));
    loop.start();
    return () => loop.stop();
  }, [visible, foreground, browsing, reduced, drift]);

  useEffect(() => {
    player.muted = !sound || !running;
    if (running) player.play();
    else player.pause();
  }, [player, running, sound]);

  function toggle() {
    if (!visible) {
      setLanding(false);
      player.currentTime = 0;
    }
    send('toggle');
    setOptions(false);
  }

  return (
    <View style={styles.scene}>
      <View style={styles.heading}>
        <Pressable accessibilityRole="button" accessibilityLabel={S.backToDistricts} onPress={close} style={styles.control}>
          <Text style={styles.symbol}>‹</Text>
        </Pressable>
        <Text accessibilityRole="header" style={styles.title}>{S.market}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={S.options} accessibilityState={{expanded: options}}
          onPress={() => setOptions(v => !v)} style={styles.control}><Text style={styles.symbol}>···</Text></Pressable>
      </View>
      <View style={styles.viewport} onLayout={({nativeEvent: { layout }}) => setSide(Math.min(layout.width, layout.height))}>
        <Pressable style={[styles.frame, { width: side, height: side }]} disabled={browsing} onPress={browse}
          accessibilityRole="button" accessibilityLabel={S.enterMarket}>
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <VideoView player={player} contentFit="contain" surfaceType="textureView"
            onFirstFrameRender={() => setReady(true)} nativeControls={false} style={StyleSheet.absoluteFill} />
          </View>
          {(!visible || !ready || landing) && (
            <Animated.View pointerEvents="none" style={styles.poster}>
              <Animated.Image resizeMode="contain" fadeDuration={0} source={POSTER}
                style={[styles.poster, {transform: [{translateY: drift}]}]} />
            </Animated.View>
          )}
        </Pressable>
      </View>
      {film === 'error' ? <Text style={styles.copy}>{S.playbackError}</Text> :
        (options || !visible || film === 'paused') && <View style={styles.transport}>
          <Pressable accessibilityRole="button" onPress={toggle} style={styles.control}>
            <Text style={styles.copy}>{labels[film]}</Text>
          </Pressable>
          <Pressable accessibilityRole="switch" accessibilityState={{ checked: sound }}
            accessibilityLabel={sound ? S.soundOff : S.soundOn}
            onPress={toggleSound} style={styles.control}>
            <View style={[styles.dot, sound && styles.on]} />
            <Text style={[styles.copy, sound && styles.gold]}>{S.sound}</Text>
          </Pressable>
        </View>}
    </View>
  );
}

const styles = StyleSheet.create({
  scene: { flex: 1, maxHeight: 680, width: '100%', maxWidth: 640, alignSelf: 'center', justifyContent: 'center', alignItems: 'center' },
  heading: { width: '100%', justifyContent: 'space-between', paddingHorizontal: space[3], flexDirection: 'row', alignItems: 'center', gap: space[4], marginBottom: space[2] },
  title: { fontFamily: 'serif', color: color.metal, fontSize: 31, letterSpacing: 1 },
  symbol: { color: color.metal, fontSize: 30 },
  viewport: { flex: 1, width: '100%', alignItems: 'center', justifyContent: 'center' },
  frame: { overflow: 'hidden', backgroundColor: color.void },
  poster: { width: '100%', height: '100%', backgroundColor: color.void },
  transport: { width: '100%', paddingHorizontal: space[5], flexDirection: 'row', alignItems: 'center', justifyContent: 'space-evenly', gap: space[3] },
  control: { minWidth: 48, minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space[2] },
  copy: { fontSize: type.pill, color: color.text },
  dot: { borderRadius: 5, width: 9, height: 9, borderColor: color.metal, borderWidth: 1 },
  on: { backgroundColor: color.metal },
  gold: { color: color.metal },
});
