import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform, type GestureResponderEvent } from 'react-native';
import { quietPeriod } from './idle';

export function useIdle(eligible: boolean) {
  const [idle, setIdle] = useState(false);
  const [clock] = useState(() => quietPeriod(setIdle));
  const focused = useRef(true);
  const touching = useRef(false);
  const reset = useCallback(() => {
    clock.reset(eligible && focused.current && !touching.current);
  }, [clock, eligible]);
  useEffect(() => {
    if (!eligible) touching.current = false;
    reset();
    if (Platform.OS !== 'android') return clock.stop;
    // The Android notification shade does not always change AppState.
    const blur = AppState.addEventListener('blur', () => {
      focused.current = false;
      touching.current = false;
      reset();
    });
    const focus = AppState.addEventListener('focus', () => { focused.current = true; reset(); });
    return () => { clock.stop(); blur.remove(); focus.remove(); };
  }, [eligible, reset, clock]);
  return {
    idle: eligible && idle, reset,
    touches: {
      onTouchStart: () => { touching.current = true; reset(); },
      onTouchEnd: (event: GestureResponderEvent) => {
        touching.current = event.nativeEvent.touches.length > 0;
        reset();
      },
      onTouchCancel: () => { touching.current = false; reset(); },
    },
  };
}
