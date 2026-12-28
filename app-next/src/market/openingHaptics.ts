import { useEventListener } from 'expo';
import * as Haptics from 'expo-haptics';
import * as SecureStore from 'expo-secure-store';
import type { VideoPlayer } from 'expo-video';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AppState, Platform, Vibration } from 'react-native';
import { openingClock, type Beat } from './openingScore';

export const vibrationKey = 'nexus.opening.vibration.v1';
export const mobileMotor = Platform.OS === 'android' || Platform.OS === 'ios';
export function readVibration() {
  return SecureStore.getItemAsync(vibrationKey).then(value => value !== 'off');
}

function playBeat([, impact, burst]: Beat) {
  try {
    if (Platform.OS === 'android' && burst) {
      Vibration.vibrate(burst);
    } else {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle[impact]).catch(() => undefined);
    }
  } catch {
    // Motor support is optional. Never interrupt the film.
  }
}

export function useOpeningHaptics(player: VideoPlayer, visible: boolean) {
  const [enabled, setEnabled] = useState(false);
  const clock = useRef(openingClock());
  const armed = useRef(false);
  const fired = useRef(false);
  useEffect(() => {
    if (!mobileMotor) return;
    let alive = true;
    void readVibration().then(value => { if (alive) setEnabled(value); }).catch(() => undefined);
    return () => { alive = false; };
  }, []);
  function stop() {
    if (!fired.current) return;
    fired.current = false;
    if (Platform.OS === 'android') {
      try { Vibration.cancel(); } catch { /* No vibrator on this device. */ }
    }
  }
  useLayoutEffect(() => {
    if (!visible || !enabled) return;
    armed.current = true;
    player.timeUpdateEventInterval = .02;
    return () => {
      armed.current = false;
      stop();
      player.timeUpdateEventInterval = 0;
    };
  }, [player, visible, enabled]);
  useEventListener(player, 'playingChange', ({isPlaying}) => {
    if (!isPlaying) stop();
  });
  useEventListener(player, 'timeUpdate', ({currentTime}) => {
    if (!armed.current || AppState.currentState !== 'active') return;
    const beat = clock.current(currentTime);
    // Ignore a stale packet delivered after the JS thread was busy.
    if (beat && player.playing && Math.abs(player.currentTime - currentTime) < .1) {
      fired.current = true;
      playBeat(beat);
    }
  });
}
