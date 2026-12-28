import { useEventListener } from 'expo';
import { useVideoPlayer, type AudioTrack } from 'expo-video';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';

/** Keep picture and sound on one decoder clock, including across a phone lock. */
export function useEntranceFilm(source: number, active: boolean, sound: boolean, finish: () => void) {
  const player = useVideoPlayer(source, video => {
    video.loop = false;
    video.audioMixingMode = 'auto';
    // Never queue an initial mute followed immediately by an unmute on Android.
    video.muted = !sound;
    video.volume = 1;
  });
  const [painted, setPainted] = useState(false);
  const [failed, setFailed] = useState(false);
  const ended = useRef(false);
  const selected = useRef(false);
  const firstFrame = useCallback(() => setPainted(true), []);

  const end = useCallback(() => {
    if (ended.current) return;
    ended.current = true;
    player.pause();
    finish();
  }, [player, finish]);

  // Select the embedded soundtrack explicitly when Android reports no active track.
  const select = useCallback((tracks: AudioTrack[]) => {
    if (Platform.OS !== 'android' || selected.current || ended.current || !tracks?.length) return;
    selected.current = true;
    if (!player.audioTrack) player.audioTrack = tracks[0];
  }, [player]);
  useEventListener(player, 'sourceLoad', event => select(event.availableAudioTracks));
  useEventListener(player, 'playToEnd', () => {
    if (active) end();
    else setFailed(true);
  });
  useEventListener(player, 'statusChange', ({status}) => {
    // A preloading error must never cut short the black interval.
    if (status === 'error') setFailed(true);
  });
  useEventListener(player, 'volumeChange', ({volume}) => {
    if (!ended.current && active && sound && !player.muted && volume === 0) player.volume = 1;
  });
  useLayoutEffect(() => {
    ended.current = false;
    return () => {
      ended.current = true;
      player.pause();
    };
  }, [player]);
  useLayoutEffect(() => {
    if (!active) player.pause();
    player.muted = !sound;
    if (sound) player.volume = 1;
  }, [active, player, sound]);

  useEffect(() => {
    if (!active || ended.current) return;
    if (failed || player.status === 'error') { end(); return; }
    // Handle a local asset that finished loading before the listener was attached.
    if (Platform.OS === 'android' && !selected.current) select(player.availableAudioTracks);
    let previous = player.currentTime;
    let misses = 0;
    let tried = false;
    let frame: number | undefined;
    if (painted) {
      frame = requestAnimationFrame(() => {
        if (!ended.current && !player.playing) player.play();
      });
    }
    const check = setInterval(() => {
      if (ended.current) return;
      const time = player.currentTime;
      // A few decoders need play() to deliver the first frame. Only try once, from zero.
      if (!painted && !tried && !player.playing && player.status === 'readyToPlay') {
        tried = true;
        player.play();
      }
      misses = painted && time > previous ? 0 : misses + 1;
      previous = time;
      if (misses >= 5) end();
    }, 850);
    return () => {
      if (frame !== undefined) cancelAnimationFrame(frame);
      clearInterval(check);
    };
  }, [active, player, painted, failed, select, end]);

  return {player, firstFrame, painted};
}
