import { useEventListener } from 'expo';
import { VideoView } from 'expo-video';
import { useEntranceFilm } from './useEntranceFilm';
import { useLayoutEffect, useRef } from 'react';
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
  const {player, firstFrame} = useEntranceFilm(FILM, active, sound, finish);
  const lit = useRef(false);
  const fading = useRef(false);
  const light = useRef(new Animated.Value(1)).current;
  useLayoutEffect(() => {
    player.timeUpdateEventInterval = .06;
    return () => light.stopAnimation();
  }, [player, light]);
  useEventListener(player, 'timeUpdate', ({currentTime}) => {
    if (!active) return;
    if (!lit.current && currentTime >= 7.6) {
      lit.current = true;
      awaken();
    }
    if (!fading.current && currentTime >= 11.76) {
      fading.current = true;
      Animated.timing(light, {toValue: 0, duration: 180, useNativeDriver: true}).start();
    }
  });
  return <Pressable style={[StyleSheet.absoluteFill, styles.studio]} accessible={false} onPress={skip}>
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, {opacity: light}]}>
      <VideoView player={player} nativeControls={false} surfaceType="textureView"
        contentFit="contain" onFirstFrameRender={firstFrame}
        style={StyleSheet.absoluteFill} />
    </Animated.View>
  </Pressable>;
}

const styles = StyleSheet.create({studio: {backgroundColor: '#000'}});
