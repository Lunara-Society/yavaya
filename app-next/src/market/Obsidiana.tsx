import { useEventListener } from 'expo';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet } from 'react-native';

const FILM = require('../../assets/districts/nexus/obsidiana.mp4');

type Props = {
  active: boolean;
  sound: boolean;
  awaken: () => void;
  finish: () => void;
  skip: () => void;
};

/** The player clock drives the rail and the dip to black, even after a screen lock. */
export function Obsidiana({active, sound, awaken, finish, skip}: Props) {
  const player = useVideoPlayer(FILM, p => {
    p.loop = false;
    p.audioMixingMode = 'mixWithOthers';
    p.muted = true;
    p.timeUpdateEventInterval = .06;
  });
  const shown = useRef(false);
  const lit = useRef(false);
  const ended = useRef(false);
  const fading = useRef(false);
  const light = useRef(new Animated.Value(1)).current;
  const end = useCallback(() => {
    if (ended.current) return;
    ended.current = true;
    finish();
  }, [finish]);

  useEventListener(player, 'playToEnd', end);
  useEventListener(player, 'statusChange', ({status}) => {
    if (status === 'error') end();
  });
  useEventListener(player, 'timeUpdate', ({currentTime}) => {
    if (!active || ended.current) return;
    if (!lit.current && currentTime >= 7.6) {
      lit.current = true;
      awaken();
    }
    if (!fading.current && currentTime >= 11.76) {
      fading.current = true;
      Animated.timing(light, {toValue: 0, duration: 180, useNativeDriver: true}).start();
    }
  });
  useLayoutEffect(() => {
    ended.current = false;
    return () => {
      ended.current = true;
      player.muted = true;
      player.pause();
      light.stopAnimation();
    };
  }, [player, light]);
  useLayoutEffect(() => { player.muted = !active || !sound; }, [active, sound, player]);
  useEffect(() => {
    if (!active) { player.pause(); return; }
    if (player.status === 'error') { end(); return; }
    player.play();
    // A broken decoder can advance the audio clock without painting a single frame.
    let previous = player.currentTime;
    let misses = 0;
    const check = setInterval(() => {
      const time = player.currentTime;
      misses = shown.current && time > previous ? 0 : misses + 1;
      previous = time;
      if (misses >= 4) end();
    }, 850);
    return () => clearInterval(check);
  }, [player, active, end]);

  return <Pressable style={[StyleSheet.absoluteFill, styles.studio]} accessible={false} onPress={skip}>
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, {opacity: light}]}>
      <VideoView player={player} nativeControls={false} surfaceType="textureView"
        contentFit="contain" onFirstFrameRender={() => { shown.current = true; }}
        style={StyleSheet.absoluteFill} />
    </Animated.View>
  </Pressable>;
}

const styles = StyleSheet.create({studio: {backgroundColor: '#000'}});
