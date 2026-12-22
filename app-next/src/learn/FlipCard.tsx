import { useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import { press, tap, tick } from '../hub/feel';
import { ink, obsidian, sheen, words } from '../hub/material';
import { CARDS as W } from '../words/moments';

/**
 * A study card in the hand: a touch turns it over, and it is dealt to the right when it was known or
 * to the left when it was not. The ones that wait are seen under it, so the pile gets thinner.
 */
const DEPTH = 1100;
const DEAL = 96;
const FLICK = 0.55;
const FAR = 1.35;
const LEAN = '9deg';
const TURN = { stiffness: 130, damping: 16, mass: 0.9, useNativeDriver: true } as const;
const BACK = { stiffness: 210, damping: 20, mass: 0.8, useNativeDriver: true } as const;
const DEAL_MS = 230;
const UNDER = [2, 1] as const;

type Props = { front: string; back: string; turned: boolean; waiting: number; width: number; height: number; still: boolean; onTurn: () => void; onDeal: (knew: boolean) => void };

export function FlipCard({ front, back, turned, waiting, width, height, still, onTurn, onDeal }: Props) {
  const over = useRef(new Animated.Value(0)).current;
  const at = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const rise = useRef(new Animated.Value(0)).current;
  const now = useRef({ onDeal, width });
  now.current = { onDeal, width };

  useEffect(() => {
    if (still) over.setValue(turned ? 1 : 0);
    else Animated.spring(over, { toValue: turned ? 1 : 0, ...TURN }).start();
  }, [over, still, turned]);

  // The next card comes up from the pile.
  useEffect(() => {
    if (still) rise.setValue(1);
    else Animated.spring(rise, { toValue: 1, ...BACK }).start();
  }, [rise, still]);

  const hands = useMemo(() => {
    let told = 0;
    return PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 8 && Math.abs(g.dx) > Math.abs(g.dy) * 1.3,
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
        Animated.timing(at, { toValue: { x: side * now.current.width * FAR, y: g.dy }, duration: DEAL_MS, easing: Easing.in(Easing.quad), useNativeDriver: true }).start(() => now.current.onDeal(side > 0));
      },
      onPanResponderTerminate: () => { told = 0; Animated.spring(at, { toValue: { x: 0, y: 0 }, ...BACK }).start(); },
    });
  }, [at]);

  const face = (from: number) => over.interpolate({ inputRange: [0, 1], outputRange: [`${from}deg`, `${from + 180}deg`] });
  const side = (sign: number) => at.x.interpolate({ inputRange: sign > 0 ? [0, DEAL] : [-DEAL, 0], outputRange: sign > 0 ? [0, 1] : [1, 0], extrapolate: 'clamp' });
  const size = { width, height };
  return (
    <View style={[size, styles.pile]}>
      {UNDER.filter((n) => waiting > n - 1).map((n) => <View key={n} style={[obsidian, styles.under, size, { transform: [{ translateY: n * 11 }, { scale: 1 - n * 0.045 }], opacity: 1 - n * 0.3 }]} />)}
      <Animated.View {...hands.panHandlers} style={[size, {
        opacity: rise,
        transform: [{ translateX: at.x }, { translateY: Animated.add(at.y, rise.interpolate({ inputRange: [0, 1], outputRange: [16, 0] })) }, { rotateZ: at.x.interpolate({ inputRange: [-width, width], outputRange: [`-${LEAN}`, LEAN] }) }, { scale: rise.interpolate({ inputRange: [0, 1], outputRange: [0.95, 1] }) }],
      }]}>
        <Pressable accessibilityRole="button" accessibilityLabel={W.side(turned ? back : front)} accessibilityLiveRegion="polite" onPress={() => { tap(); onTurn(); }} style={size}>
          <Animated.View style={[obsidian, styles.face, size, { transform: [{ perspective: DEPTH }, { rotateY: face(0) }] }]}>
            <View pointerEvents="none" style={[sheen, styles.light]} />
            <Text adjustsFontSizeToFit minimumFontScale={0.6} numberOfLines={5} style={styles.front}>{front}</Text>
            <Text style={[words.label, styles.foot]}>{W.turn}</Text>
          </Animated.View>
          <Animated.View style={[styles.paper, styles.face, size, { transform: [{ perspective: DEPTH }, { rotateY: face(180) }] }]}>
            <Text style={styles.small}>{front}</Text>
            <View style={styles.rule} />
            <Text adjustsFontSizeToFit minimumFontScale={0.6} numberOfLines={5} style={styles.back}>{back}</Text>
          </Animated.View>
        </Pressable>
        <Animated.Text style={[styles.verdict, styles.right, { opacity: side(-1) }]}>{W.again}</Animated.Text>
        <Animated.Text style={[styles.verdict, styles.left, { opacity: side(1) }]}>{W.know}</Animated.Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  pile: { alignSelf: 'center', marginBottom: 24 },
  under: { position: 'absolute', borderRadius: 26, borderWidth: 1, borderColor: 'rgba(233,207,150,0.26)' },
  face: { position: 'absolute', borderRadius: 26, padding: 26, alignItems: 'center', justifyContent: 'center', gap: 14, backfaceVisibility: 'hidden' },
  light: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, borderRadius: 26 },
  front: { fontFamily: 'serif', fontSize: 31, lineHeight: 40, textAlign: 'center', color: ink.title },
  foot: { position: 'absolute', bottom: 18 },
  paper: { backgroundColor: '#F7F2E6', boxShadow: 'inset 0 1px 0 #FFFFFF, inset 0 -2px 0 rgba(120,93,37,0.35), 0 22px 34px rgba(0,0,0,0.55)' },
  small: { fontSize: 16, lineHeight: 22, textAlign: 'center', color: '#6A604A' },
  rule: { width: 54, height: 1.5, backgroundColor: '#B9975A' },
  back: { fontFamily: 'serif', fontSize: 30, lineHeight: 39, textAlign: 'center', color: '#191509' },
  verdict: { position: 'absolute', top: 18, fontSize: 16, fontWeight: '700', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10, overflow: 'hidden' },
  left: { left: 18, color: ink.onGold, backgroundColor: '#DDBB79' },
  right: { right: 18, color: '#1D0B06', backgroundColor: ink.ember },
});
