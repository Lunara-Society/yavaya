/* eslint-disable ts-patterns/no-magic-numbers -- a timeline: milliseconds and scale factors of the assembly */
import { Easing, withDelay, withTiming } from 'react-native-reanimated';

/**
 * Information that assembles instead of appearing (Omnis, chapter I, section
 * 05). A panel forms first as a thin line of light, then opens into its
 * surface, and only then do its words come into focus; dismissed, it folds
 * back into a line and is gone. Plain view transforms (no full-screen
 * shaders, which blacked out the owner's phone), and interruptible: removing
 * the panel mid-assembly simply dissolves it from where it is. Use as a
 * Reanimated layout animation: entering={Assemble} exiting={Dissolve}.
 */
const OPEN = Easing.bezier(0.2, 0, 0, 1);
const LINE_MS = 160;
const SURFACE_MS = 360;
const FOCUS_MS = 260;

export function Assemble() {
  'worklet';
  return {
    initialValues: { opacity: 0, transform: [{ scaleY: 0.03 }, { scaleX: 0.86 }, { translateY: 6 }] },
    animations: {
      opacity: withTiming(1, { duration: LINE_MS }),
      transform: [
        { scaleY: withDelay(LINE_MS, withTiming(1, { duration: SURFACE_MS, easing: OPEN })) },
        { scaleX: withTiming(1, { duration: LINE_MS + FOCUS_MS, easing: OPEN }) },
        { translateY: withDelay(LINE_MS, withTiming(0, { duration: SURFACE_MS, easing: OPEN })) },
      ],
    },
  };
}

export function Dissolve() {
  'worklet';
  return {
    initialValues: { opacity: 1, transform: [{ scaleY: 1 }, { scaleX: 1 }] },
    animations: {
      opacity: withDelay(LINE_MS, withTiming(0, { duration: LINE_MS })),
      transform: [{ scaleY: withTiming(0.03, { duration: LINE_MS + 40, easing: OPEN }) }, { scaleX: withTiming(0.9, { duration: LINE_MS * 2 }) }],
    },
  };
}
