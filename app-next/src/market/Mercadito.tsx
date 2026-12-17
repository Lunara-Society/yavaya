import { useEventListener } from 'expo';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect, useReducer, useState } from 'react';
import { AccessibilityInfo, AppState, BackHandler, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { color, space, type } from '../design/tokens';
import { S } from '../strings';
import { changeFilm, shouldPlay } from './playback';

const FILM = require('../../assets/districts/mercadito-v2.mp4');
const POSTER = require('../../assets/districts/mercadito.jpg');
const labels = {
  poster: S.marketStart, playing: S.marketPause, paused: S.marketResume,
  finished: S.marketReplay, error: S.playbackError,
};

export function Mercadito({ autoStart, browsing }: { autoStart: boolean; browsing: boolean }) {
  const [film, send] = useReducer(changeFilm, 'poster');
  const [foreground, setForeground] = useState(AppState.currentState === 'active');
  const [sound, setSound] = useState(false);
  const [progress, setProgress] = useState(0);
  const [side, setSide] = useState(0);
  const [ready, setReady] = useState(false);
  const player = useVideoPlayer(FILM, p => {
    p.muted = true;
    p.loop = false;
    p.audioMixingMode = 'mixWithOthers';
    p.timeUpdateEventInterval = 0.25;
  });
  const visible = film === 'playing' || film === 'paused';
  const running = shouldPlay(film, foreground, browsing);

  useEventListener(player, 'statusChange', ({ status }) => {
    if (status === 'error') send('error');
  });
  useEventListener(player, 'playToEnd', () => send('ended'));
  useEventListener(player, 'timeUpdate', ({ currentTime }) => {
    if (player.duration > 0) setProgress(Math.min(1, Math.max(0, currentTime / player.duration)));
  });

  useEffect(() => {
    let active = true;
    if (player.status === 'error') send('error');
    const app = AppState.addEventListener('change', s => setForeground(s === 'active'));
    const motion = AccessibilityInfo.addEventListener('reduceMotionChanged', reduced => {
      if (reduced) { active = false; send('pause'); }
    });
    if (autoStart) {
      void AccessibilityInfo.isReduceMotionEnabled().then(reduced => {
        if (active && !reduced) send('autoplay');
      }).catch(() => undefined);
    }
    return () => { active = false; app.remove(); motion.remove(); };
  }, [player, autoStart]);

  useEffect(() => {
    if (!visible) return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      send('stop');
      return true;
    });
    return () => back.remove();
  }, [visible]);

  useEffect(() => {
    player.muted = !sound || !running;
    if (running) player.play();
    else player.pause();
  }, [player, running, sound]);

  function toggle() {
    if (!visible) {
      setProgress(0);
      player.currentTime = 0;
    }
    send('toggle');
  }

  return (
    <View style={styles.scene}>
      <View style={styles.heading}>
        <View style={styles.rule} />
        <Text accessibilityRole="header" style={styles.title}>{S.market}</Text>
        <View style={styles.rule} />
      </View>
      <View style={styles.viewport} onLayout={({nativeEvent: { layout }}) => setSide(Math.min(layout.width, layout.height))}>
        <Pressable style={[styles.frame, { width: side, height: side }]} disabled={film === 'error'} onPress={toggle}
          accessible={false} importantForAccessibility="no-hide-descendants">
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <VideoView player={player} contentFit="contain" surfaceType="textureView"
            onFirstFrameRender={() => setReady(true)} nativeControls={false} style={StyleSheet.absoluteFill} />
          </View>
          {(!visible || !ready) && <Image resizeMode="contain" source={POSTER} style={styles.poster} />}
        </Pressable>
      </View>
      {film === 'error' ? <Text style={styles.copy}>{S.playbackError}</Text> :
        <View style={styles.transport}>
          <Pressable accessibilityRole="button" onPress={toggle} style={styles.control}>
            <Text style={styles.copy}>{labels[film]}</Text>
          </Pressable>
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${(film === 'finished' ? 1 : progress) * 100}%` }]} />
          </View>
          <Pressable accessibilityRole="switch" accessibilityState={{ checked: sound }}
            accessibilityLabel={sound ? S.soundOff : S.soundOn}
            onPress={() => setSound(s => !s)} style={styles.control}>
            <View style={[styles.dot, sound && styles.on]} />
            <Text style={[styles.copy, sound && styles.gold]}>{S.sound}</Text>
          </Pressable>
        </View>}
    </View>
  );
}

const styles = StyleSheet.create({
  scene: { flex: 1, maxHeight: 680, width: '100%', maxWidth: 640, alignSelf: 'center', justifyContent: 'center', alignItems: 'center' },
  heading: { flexDirection: 'row', alignItems: 'center', gap: space[4], marginBottom: space[2] },
  title: { fontFamily: 'serif', color: color.metal, fontSize: 31, letterSpacing: 1 },
  rule: { width: 28, height: StyleSheet.hairlineWidth, backgroundColor: color.metal },
  viewport: { flex: 1, width: '100%', alignItems: 'center', justifyContent: 'center' },
  frame: { overflow: 'hidden', backgroundColor: color.void },
  poster: { width: '100%', height: '100%', backgroundColor: color.void },
  transport: { width: '100%', paddingHorizontal: space[5], flexDirection: 'row', alignItems: 'center', gap: space[3] },
  control: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space[2] },
  copy: { fontSize: type.pill, color: color.text },
  track: { flex: 1, height: 2, backgroundColor: color.hairline },
  fill: { height: 2, backgroundColor: color.metal },
  dot: { borderRadius: 5, width: 9, height: 9, borderColor: color.metal, borderWidth: 1 },
  on: { backgroundColor: color.metal },
  gold: { color: color.metal },
});
