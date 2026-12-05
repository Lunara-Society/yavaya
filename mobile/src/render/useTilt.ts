import { useSharedValue, type SharedValue } from 'react-native-reanimated';

/**
 * Device tilt for parallax: removed at the owner's request (design review,
 * AX-D060). The rotation sensor is no longer read anywhere; every place that
 * took a tilt receives a still value, so nothing moves when the phone moves.
 * The signature stays so the callers keep their shape.
 */
export function useTilt(_enabled: boolean): SharedValue<{ x: number; y: number }> {
  return useSharedValue({ x: 0, y: 0 });
}
