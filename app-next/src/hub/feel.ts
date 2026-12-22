import * as Haptics from 'expo-haptics';
import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/**
 * What the hand feels. Each is one short, different touch, so the member learns them without
 * looking: a tick is a value passing, a tap is something chosen, done is finished, wrong is refused.
 * A phone without a motor simply does nothing.
 */
const quietly = (feel: Promise<void>): void => { feel.catch(() => undefined); };

export const tick = (): void => quietly(Haptics.selectionAsync());
export const tap = (): void => quietly(Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
export const press = (): void => quietly(Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium));
export const done = (): void => quietly(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
export const wrong = (): void => quietly(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning));

/** True when the phone asks for less movement. Everything still works; it just arrives without travelling. */
export function useStill(): boolean {
  const [still, setStill] = useState(false);
  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled().then((value) => { if (alive) setStill(value); }, () => undefined);
    const watch = AccessibilityInfo.addEventListener('reduceMotionChanged', setStill);
    return () => { alive = false; watch.remove(); };
  }, []);
  return still;
}
