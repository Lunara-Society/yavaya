import { useEventListener } from 'expo';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import { StyleSheet } from 'react-native';

const FILM = require('../../assets/districts/nexus/roxi-opening.mp4');

type Props = { active: boolean; sound: boolean; cut: () => void };

/** The last video frame is the gold pulse. Never time the cut from mount or from network readiness. */
export function RoxiOpening({active, sound, cut}: Props) {
  const player = useVideoPlayer(FILM, video => {
    video.loop = false;
    video.muted = true;
    video.audioMixingMode = 'mixWithOthers';
  });
  const shown = useRef(false);
  const ended = useRef(false);
  const end = useCallback(() => {
    if (ended.current) return;
    ended.current = true;
    player.muted = true;
    player.pause();
    cut();
  }, [player, cut]);

  useEventListener(player, 'playToEnd', end);
  useEventListener(player, 'statusChange', ({status}) => {
    if (status === 'error') end();
  });
  useLayoutEffect(() => {
    ended.current = false;
    return () => {
      ended.current = true;
      player.muted = true;
      player.pause();
    };
  }, [player]);
  useLayoutEffect(() => {
    player.muted = !active || !sound || ended.current;
    if (!active) player.pause();
  }, [active, player, sound]);
  useEffect(() => {
    if (!active || ended.current) return;
    if (player.status === 'error') { end(); return; }
    player.play();
    // Escape a stalled decoder or audio-only playback. A lock suspends this watchdog too.
    let previous = player.currentTime;
    let misses = 0;
    const check = setInterval(() => {
      const time = player.currentTime;
      misses = shown.current && time > previous ? 0 : misses + 1;
      previous = time;
      if (misses >= 5) end();
    }, 850);
    return () => clearInterval(check);
  }, [active, player, end]);

  return <VideoView player={player} nativeControls={false} surfaceType="textureView"
    contentFit="contain" onFirstFrameRender={() => { shown.current = true; }}
    style={StyleSheet.absoluteFill} />;
}
