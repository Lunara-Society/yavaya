import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { done, tap, useStill, wrong } from '../hub/feel';
import { Key, Keys } from '../hub/Keys';
import { Gold, Room } from '../hub/kit';
import { gradient } from '../hub/material';
import { LETTERS as W, SIGNS, type Sign } from '../words/letters';
import { among, shuffled } from './lessons';
import { useTeller } from './useTeller';

/**
 * What is written on walls and doors. These are not learned letter by letter: they are recognised whole, by who cannot read
 * yet, and on the first day. So they look as they do outside, enamelled plates, and each says what it asks of you.
 */
const ENAMEL: Record<Sign['kind'], { base: string; light: string; dark: string; ink: string }> = {
  stop: { base: '#8F1F1C', light: '#B3352F', dark: '#5F100F', ink: '#FBF3E6' },
  danger: { base: '#D29A15', light: '#EDBE45', dark: '#9A6D08', ink: '#17120A' },
  way: { base: '#13603C', light: '#24825A', dark: '#0A3D25', ink: '#F4F6EE' },
  place: { base: '#1C4077', light: '#335F9F', dark: '#102848', ink: '#F3F5F9' },
  door: { base: '#DDD3BE', light: '#F3ECDD', dark: '#AFA48C', ink: '#1C1811' },
};
const SPRING = { tension: 200, friction: 16, useNativeDriver: true } as const;
const ROUNDS = 6;
/** The letters' height, and how many of them fit in it: a longer word is smaller. */
const MIDDLE = 23;
const LARGE = 38;
const FITS = 8.4;

export function Signs({ onBack }: { onBack: () => void }) {
  const { tell, hush } = useTeller();
  const [lit, setLit] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const say = useRef(tell);
  say.current = tell;
  useEffect(() => { if (!playing) say.current([{ say: W.signsHello }]); }, [playing]);
  if (playing) return <Which onBack={() => { hush(); setPlaying(false); }} />;
  return (
    <Room title={W.signs} line={W.signsLine} onBack={() => { hush(); onBack(); }} footer={<Gold icon="hear" label={W.signsPlay} onPress={() => { hush(); setPlaying(true); }} />}>
      <View style={styles.wall}>
        {SIGNS.map((sign) => <Plate key={sign.id} sign={sign} lit={lit === sign.id} onPress={() => tell([{ say: sign.says, on: () => setLit(sign.id) }], () => setLit(null))} />)}
      </View>
    </Room>
  );
}

/** One is said, three are there. */
function Which({ onBack }: { onBack: () => void }) {
  const { tell } = useTeller();
  const [round, setRound] = useState(0);
  const [seed] = useState(() => Date.now() % 100000);
  const [missed, setMissed] = useState<readonly string[]>([]);
  const [found, setFound] = useState(false);
  const asked = useMemo(() => shuffled(SIGNS, seed).slice(0, ROUNDS), [seed]);
  const sign = asked[round]!;
  const choices = useMemo(() => among(sign, SIGNS, seed + round), [round, seed, sign]);
  const ask = () => tell([{ say: W.signAsk(sign.text.toLowerCase()) }]);
  const now = useRef(ask);
  now.current = ask;
  useEffect(() => now.current(), [round]);
  const last = round + 1 >= ROUNDS;
  const choose = (choice: Sign) => {
    if (found) return;
    if (choice.id !== sign.id) {
      wrong();
      setMissed((before) => [...before, choice.id]);
      tell([{ say: W.signNot(choice.text.toLowerCase(), sign.text.toLowerCase()) }]);
      return;
    }
    done();
    setFound(true);
    tell([{ say: `${W.right[round % W.right.length]} ${sign.says}` }]);
  };
  const next = () => { if (last) return onBack(); setMissed([]); setFound(false); return setRound(round + 1); };
  return (
    <Room title={W.signsPlay} line={W.signsPlayLine} onBack={onBack} page={String(round)}
      footer={<Keys><Key icon="hear" label={W.hear} onPress={() => now.current()} /><Key large icon={last ? 'check' : 'next'} label={last ? W.signsStop : W.next} disabled={!found} onPress={next} /><View style={styles.gap} /></Keys>}>
      <View style={styles.three}>
        {choices.map((choice) => <Plate key={choice.id} sign={choice} wide lit={found && choice.id === sign.id} off={missed.includes(choice.id) || (found && choice.id !== sign.id)} onPress={() => choose(choice)} />)}
      </View>
    </Room>
  );
}

function Plate({ sign, lit, off = false, wide = false, onPress }: { sign: Sign; lit: boolean; off?: boolean; wide?: boolean; onPress: () => void }) {
  const still = useStill();
  const up = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (still) up.setValue(lit ? 1 : 0);
    else Animated.spring(up, { toValue: lit ? 1 : 0, ...SPRING }).start();
  }, [lit, still, up]);
  const { base, light, dark, ink } = ENAMEL[sign.kind];
  const face: ViewStyle = { backgroundColor: base, ...gradient(`linear-gradient(162deg, ${light} 0%, ${base} 46%, ${dark} 100%)`) };
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={sign.text} accessibilityState={{ disabled: off }} disabled={off} onPressIn={tap} onPress={onPress} style={wide ? null : styles.half}>
      <Animated.View style={[styles.plate, face, wide && styles.tall, off && styles.off, { transform: [{ scale: up.interpolate({ inputRange: [0, 1], outputRange: [1, 1.045] }) }, { translateY: up.interpolate({ inputRange: [0, 1], outputRange: [0, -3] }) }] }]}>
        <View style={[styles.line, { borderColor: ink }]}>
          <Text style={[styles.text, { color: ink, fontSize: Math.min(wide ? LARGE : MIDDLE, (wide ? LARGE : MIDDLE) * (FITS / sign.text.length)) }]} numberOfLines={1} maxFontSizeMultiplier={1}>{sign.text}</Text>
        </View>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wall: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 14 },
  three: { gap: 16 },
  half: { width: '48.300%' },
  plate: { height: 84, borderRadius: 9, padding: 5, boxShadow: '0 10px 18px rgba(0,0,0,0.55), inset 0 1px 0 rgba(255,255,255,0.28), inset 0 -2px 3px rgba(0,0,0,0.35)' },
  tall: { height: 112 },
  off: { opacity: 0.3 },
  line: { flex: 1, borderWidth: 2, borderRadius: 6, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  text: { fontWeight: '800', letterSpacing: 0.6 },
  gap: { width: 60 },
});
