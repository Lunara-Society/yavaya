import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import { press, tap, tick } from '../hub/feel';
import { ink, words } from '../hub/material';
import { CARDS as W } from '../words/moments';

/**
 * A study card in the hand: a touch turns it over, and it is dealt to the right when it was known or
 * to the left when it was not. The ones that wait are seen under it, so the pile gets thinner.
 */
const DEAL = 96;
const FLICK = 0.55;
const FAR = 1.35;
const LEAN = '9deg';
const HALF_TURN_MS = 145;
const BACK = { stiffness: 210, damping: 20, mass: 0.8, useNativeDriver: true } as const;
const DEAL_MS = 230;
const UNDER = [2, 1] as const;

type Props = { front: string; back: string; turned: boolean; waiting: number; width: number; height: number; still: boolean; onTurn: () => void; onDeal: (knew: boolean) => void };

export function FlipCard({ front, back, turned, waiting, width, height, still, onTurn, onDeal }: Props) {
  const [showBack, setShowBack] = useState(turned);
  const span = useRef(new Animated.Value(1)).current;
  const at = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const rise = useRef(new Animated.Value(0)).current;
  const now = useRef({ onDeal, width, still });
  now.current = { onDeal, width, still };
  const dealing = useRef(false);

  // Keep one face mounted. A second, reversed layer with perspective and
  // inset shadows was expensive even when it was hidden on first paint.
  useLayoutEffect(() => {
    if (still) {
      span.setValue(1);
      setShowBack(turned);
      return;
    }
    const closing = showBack !== turned;
    const half = Animated.timing(span, {
      toValue: closing ? 0.035 : 1, duration: HALF_TURN_MS,
      easing: closing ? Easing.in(Easing.quad) : Easing.out(Easing.quad),
      useNativeDriver: true,
    });
    half.start(({ finished }) => { if (finished && closing) setShowBack(turned); });
    return () => half.stop();
  }, [showBack, span, still, turned]);

  useLayoutEffect(() => () => {
    dealing.current = false;
    at.stopAnimation();
  }, [at]);

  // The next card comes up from the pile.
  useEffect(() => {
    if (still) rise.setValue(1);
    else Animated.spring(rise, { toValue: 1, ...BACK }).start();
  }, [rise, still]);

  const hands = useMemo(() => {
    let told = 0;
    return PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => !dealing.current && Math.abs(g.dx) > 8 && Math.abs(g.dx) > Math.abs(g.dy) * 1.3,
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_, g) => {
        at.setValue({ x: g.dx, y: g.dy * 0.35 });
        const side = Math.abs(g.dx) > DEAL ? Math.sign(g.dx) : 0;
        if (side !== told) { told = side; if (side) tick(); }
      },
      onPanResponderRelease: (_, g) => {
        told = 0;
        const dealt = Math.abs(g.dx) > DEAL || Math.abs(g.vx) > FLICK;
        if (!dealt) { Animated.spring(at, { toValue: { x: 0, y: 0 }, ...BACK }).start(); return; }
        const side = Math.sign(g.dx || g.vx);
        press();
        if (now.current.still) { now.current.onDeal(side > 0); return; }
        dealing.current = true;
        Animated.timing(at, { toValue: { x: side * now.current.width * FAR, y: g.dy }, duration: DEAL_MS, easing: Easing.in(Easing.quad), useNativeDriver: true }).start(({ finished }) => {
          if (finished && dealing.current) now.current.onDeal(side > 0);
          dealing.current = false;
        });
      },
      onPanResponderTerminate: () => { told = 0; Animated.spring(at, { toValue: { x: 0, y: 0 }, ...BACK }).start(); },
    });
  }, [at]);

  const side = (sign: number) => at.x.interpolate({ inputRange: sign > 0 ? [0, DEAL] : [-DEAL, 0], outputRange: sign > 0 ? [0, 1] : [1, 0], extrapolate: 'clamp' });
  const size = { width, height };
  return (
    <View style={[size, styles.pile]}>
      {UNDER.filter((n) => waiting > n - 1).map((n) => <View key={n} pointerEvents="none" style={[styles.under, size, { transform: [{ translateY: n * 11 }, { scale: 1 - n * 0.045 }], opacity: 1 - n * 0.3 }]} />)}
      <Animated.View {...hands.panHandlers} style={[size, {
        opacity: rise,
        transform: [{ translateX: at.x }, { translateY: Animated.add(at.y, rise.interpolate({ inputRange: [0, 1], outputRange: [16, 0] })) }, { rotateZ: at.x.interpolate({ inputRange: [-width, width], outputRange: [`-${LEAN}`, LEAN] }) }, { scale: rise.interpolate({ inputRange: [0, 1], outputRange: [0.95, 1] }) }],
      }]}>
        <Pressable accessibilityRole="button" accessibilityLabel={W.side(showBack ? back : front)} accessibilityLiveRegion="polite" onPress={() => { if (!dealing.current) { tap(); onTurn(); } }} style={size}>
          <Animated.View style={[styles.face, showBack ? styles.paper : styles.glass, size, { transform: [{ scaleX: span }] }]}>
            {showBack ? (
              <>
                <Text numberOfLines={2} style={styles.small}>{front}</Text>
                <View style={styles.rule} />
                <Text adjustsFontSizeToFit minimumFontScale={0.6} numberOfLines={5} style={styles.back}>{back}</Text>
              </>
            ) : (
              <>
                <Text adjustsFontSizeToFit minimumFontScale={0.6} numberOfLines={5} style={styles.front}>{front}</Text>
                <Text style={[words.label, styles.foot]}>{W.turn}</Text>
              </>
            )}
          </Animated.View>
        </Pressable>
        <View pointerEvents="none" importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
          <Animated.Text style={[styles.verdict, styles.right, { opacity: side(-1) }]}>{W.again}</Animated.Text>
          <Animated.Text style={[styles.verdict, styles.left, { opacity: side(1) }]}>{W.know}</Animated.Text>
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  pile: { alignSelf: 'center', marginBottom: 24 },
  under: { position: 'absolute', backgroundColor: '#141922', borderRadius: 26, borderWidth: 1, borderColor: 'rgba(233,207,150,0.26)' },
  face: { borderWidth: 1, borderRadius: 26, padding: 26, alignItems: 'center', justifyContent: 'center', gap: 14 },
  glass: { backgroundColor: '#131821', borderColor: 'rgba(233,207,150,0.22)', borderTopColor: '#927A50' },
  front: { fontFamily: 'serif', fontSize: 31, lineHeight: 40, textAlign: 'center', color: ink.title },
  foot: { position: 'absolute', bottom: 18 },
  paper: { backgroundColor: '#F7F2E6', borderColor: '#CDBB99', borderTopColor: '#FFFFFF' },
  small: { fontSize: 16, lineHeight: 22, textAlign: 'center', color: '#6A604A' },
  rule: { width: 54, height: 1.5, backgroundColor: '#B9975A' },
  back: { fontFamily: 'serif', fontSize: 30, lineHeight: 39, textAlign: 'center', color: '#191509' },
  verdict: { position: 'absolute', top: 18, fontSize: 16, fontWeight: '700', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10, overflow: 'hidden' },
  left: { left: 18, color: ink.onGold, backgroundColor: '#DDBB79' },
  right: { right: 18, color: '#1D0B06', backgroundColor: ink.ember },
});
