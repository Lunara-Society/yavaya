import { useEventListener } from 'expo';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { GREETING_AT_SECONDS } from '../roxi/greeting';

const INTRO = require('../../assets/districts/nexus/guardian.mp4');

export function Guardian({active, greet, finish, sound}: {
  active: boolean; greet: () => void; finish: () => void; sound: boolean;
}) {
  const player = useVideoPlayer(INTRO, p => {
    p.audioMixingMode = 'mixWithOthers';
    p.timeUpdateEventInterval = .12;
    p.loop = false;
  });
  const spoke = useRef(false);
  const tick = useRef(0);
  useEventListener(player, 'playToEnd', finish);
  useEventListener(player, 'statusChange', ({status}) => { if (status === 'error') finish(); });
  useEventListener(player, 'timeUpdate', ({currentTime}) => {
    tick.current = currentTime;
    if (active && !spoke.current && currentTime >= GREETING_AT_SECONDS) {
      spoke.current = true;
      greet();
    }
  });
  useEffect(() => {
    player.muted = !sound;
    if (!active) { player.pause(); return; }
    if (player.status === 'error') { finish(); return; }
    player.play();
    let last = tick.current;
    const timer = setInterval(() => {
      if (tick.current <= last) finish();
      last = tick.current;
    }, 3000);
    return () => clearInterval(timer);
  }, [active, finish, player, sound]);
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, {backgroundColor:'#000'}]}>
      <VideoView player={player} nativeControls={false} surfaceType="textureView"
        contentFit="contain" style={StyleSheet.absoluteFill} />
    </View>
  );
}
