import { useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, PanResponder, StyleSheet, Text, View } from 'react-native';
import { tick, useStill } from '../hub/feel';
import { MOTO as W } from '../words/moto';

/**
 * The counter of a motorcycle: numbers on wheels, one behind each other. It rolls from the kilometres it had to the ones it
 * has, each wheel at its own pace; and while it is being set, every wheel turns under a finger, as on a padlock.
 */
export const WHEELS = 6;
export const MOST_KM = 10 ** WHEELS - 1;
const CELL = 52;
const TEN = 10;
const DIGITS = [...Array.from({ length: TEN }, (_, i) => i), 0];
const ROLL_MS = 2400;
/** However many kilometres have gone by, a wheel goes round only so many times: it is seen turning, not spinning. */
const MOST_ROUNDS = 3;
const SETTLE = { stiffness: 240, damping: 24, mass: 0.6, useNativeDriver: true } as const;
const digitOf = (km: number, at: number) => Math.floor(km / TEN ** at) % TEN;
/** How far a wheel has gone in all: the tens have moved once for every ten that the units have. */
const stepsOf = (km: number, at: number) => Math.floor(km / TEN ** at);

type Props = { km: number; label: string; /** While it is being set: the kilometres its wheels say. */ onSet?: (km: number) => void };

export function Odometer({ km, label, onSet }: Props) {
  const places = Array.from({ length: WHEELS }, (_, i) => WHEELS - 1 - i);
  return (
    <View style={styles.window} accessible={!onSet} accessibilityLabel={`${label}: ${W.km(km)}`}>
      {places.map((at) => (
        <Wheel key={at} at={at} km={km} idle={km < TEN ** at && at > 0}
          onTurn={onSet ? (digit) => onSet(km + (digit - digitOf(km, at)) * TEN ** at) : undefined} />
      ))}
    </View>
  );
}

function Wheel({ at, km, idle, onTurn }: { at: number; km: number; /** A zero in front of everything: it is there, but it says nothing. */ idle: boolean; onTurn?: (digit: number) => void }) {
  const still = useStill();
  const steps = stepsOf(km, at);
  const digit = digitOf(km, at);
  const loose = Boolean(onTurn);
  const turned = useRef(new Animated.Value(steps)).current;
  const shown = useRef(steps);
  const own = useRef(false);
  useEffect(() => {
    const [from, to] = [shown.current, steps];
    shown.current = steps;
    if (own.current) { own.current = false; return undefined; }
    // While it is being set each wheel is on its own: the others stay where they are.
    if (still || loose || from === to) { turned.setValue(to); return undefined; }
    // It begins on the number it was showing, and does not go round more than can be followed.
    const far = to - from;
    turned.setValue(Math.abs(far) > MOST_ROUNDS * TEN ? to - Math.sign(far) * MOST_ROUNDS * TEN - (far % TEN) : from);
    const roll = Animated.timing(turned, { toValue: to, duration: ROLL_MS, easing: Easing.inOut(Easing.cubic), useNativeDriver: true });
    roll.start();
    return () => roll.stop();
  }, [loose, steps, still, turned]);

  const now = useRef({ digit, onTurn });
  now.current = { digit, onTurn };
  const hands = useMemo(() => {
    const held = { from: 0, digit: 0 };
    const set = (next: number) => {
      const said = ((next % TEN) + TEN) % TEN;
      if (said === held.digit) return;
      held.digit = said;
      own.current = true;
      tick();
      now.current.onTurn?.(said);
    };
    const settle = (to: number) => Animated.spring(turned, { toValue: to, ...SETTLE }).start();
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => { turned.stopAnimation(); Object.assign(held, { from: now.current.digit, digit: now.current.digit }); turned.setValue(held.from); },
      onPanResponderMove: (_, { dy }) => { const next = held.from - dy / CELL; turned.setValue(next); set(Math.round(next)); },
      onPanResponderRelease: (_, { dy }) => {
        // Only touched: one more.
        const to = Math.abs(dy) < CELL / TEN ? held.from + 1 : Math.round(held.from - dy / CELL);
        set(to);
        settle(to);
      },
      onPanResponderTerminate: () => settle(held.digit),
    });
  }, [turned]);
  const nudge = (by: number) => { own.current = false; onTurn?.((digit + by + TEN) % TEN); };
  return (
    <View style={[styles.wheel, onTurn && styles.loose]} {...(onTurn ? hands.panHandlers : {})}
      {...(onTurn ? { accessible: true, accessibilityRole: 'adjustable' as const, accessibilityLabel: W.wheel(at), accessibilityValue: { text: String(digit) }, accessibilityActions: [{ name: 'increment' }, { name: 'decrement' }], onAccessibilityAction: (event: { nativeEvent: { actionName: string } }) => nudge(event.nativeEvent.actionName === 'increment' ? 1 : -1) } : {})}>
      <Animated.View style={{ transform: [{ translateY: Animated.multiply(Animated.modulo(turned, TEN), -CELL) }] }}>
        {DIGITS.map((number, i) => <Text key={i} style={[styles.digit, idle && !onTurn && styles.idle]}>{number}</Text>)}
      </Animated.View>
      <View pointerEvents="none" style={styles.round} />
    </View>
  );
}

const styles = StyleSheet.create({
  window: { alignSelf: 'center', flexDirection: 'row', gap: 3, padding: 7, borderRadius: 16, backgroundColor: '#07090D', boxShadow: 'inset 0 2px 7px rgba(0,0,0,0.9), 0 0 0 1px rgba(233,207,150,0.34), 0 14px 22px rgba(0,0,0,0.5)' },
  wheel: { width: 42, height: CELL, borderRadius: 7, overflow: 'hidden', backgroundColor: '#171A20' },
  loose: { backgroundColor: '#1E222B' },
  digit: { height: CELL, lineHeight: CELL, textAlign: 'center', fontSize: 31, fontWeight: '500', color: '#F4EDDC', fontVariant: ['tabular-nums'], includeFontPadding: false },
  idle: { color: 'rgba(244,237,220,0.3)' },
  /** The side of a wheel falls into the dark above and below. */
  round: { ...StyleSheet.absoluteFill, backgroundImage: 'linear-gradient(180deg, rgba(4,5,8,0.94) 0%, rgba(4,5,8,0.4) 20%, rgba(255,255,255,0.07) 42%, rgba(255,255,255,0.02) 58%, rgba(4,5,8,0.42) 80%, rgba(4,5,8,0.95) 100%)' },
});
