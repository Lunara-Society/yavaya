import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { tick } from '../hub/feel';
import { Quiet, Room } from '../hub/kit';
import { gold, ink, recess, words } from '../hub/material';
import { AID } from '../words/aid';
import { FASTEST, paceOf, rateOf, SLOWEST, STOPPED_MS } from './aidFacts';
import { AidStage } from './AidStage';
import { useBeat } from './useBeat';

/** The beat, before it is ever needed: whoever taps, pushes. The golden figure pushes with them, and says how fast it goes. */
const LOW = 60;
const HIGH = 160;
const RESTS_MS = 6000;
const part = (rate: number) => Math.max(0, Math.min(1, (rate - LOW) / (HIGH - LOW)));
const share = (value: number) => `${Math.round(value * 100)}%` as const;

export function AidPractice({ onBack }: { onBack: () => void }) {
  const taps = useRef<number[]>([]);
  const [pushes, setPushes] = useState(0);
  const [rate, setRate] = useState<number | null>(null);
  const [heard, setHeard] = useState(false);
  const { time } = useBeat({ on: heard, breaths: false, loud: true });
  // Nobody taps: what they did stays a moment, and then it begins again.
  useEffect(() => {
    if (pushes === 0) return undefined;
    const rest = setTimeout(() => { taps.current = []; setRate(null); setPushes(0); }, RESTS_MS);
    return () => clearTimeout(rest);
  }, [pushes]);
  const push = () => {
    const now = performance.now();
    // Whoever stopped begins again: what was before does not count.
    taps.current = now - (taps.current.at(-1) ?? 0) > STOPPED_MS ? [now] : [...taps.current, now].slice(-12);
    tick();
    setPushes((n) => n + 1);
    setRate(rateOf(taps.current));
  };
  const pace = rate === null ? null : paceOf(rate);
  return (
    <Room title={AID.practice} line={AID.practiceHow} onBack={onBack} stage={<AidStage act="press" time={pushes === 0 && time ? time : 'finger'} pushes={pushes} onPush={push} />}
      footer={<Quiet label={heard ? AID.practiceQuiet : AID.practiceHear} icon={heard ? 'square' : 'hear'} onPress={() => setHeard(!heard)} />}>
      <View style={styles.told} accessibilityLiveRegion="polite">
        {pace ? <Text style={styles.rate} maxFontSizeMultiplier={1.1}>{rate}</Text> : null}
        <View>
          {pace ? <Text style={words.soft}>{AID.perMinute}</Text> : null}
          <Text style={[words.heading, pace === 'good' && { color: ink.gold }]}>{pace ? AID.pace[pace] : AID.practiceRest}</Text>
        </View>
      </View>
      <View style={[recess, styles.gauge]}>
        <View style={[gold, styles.good, { left: share(part(SLOWEST)), width: share(part(FASTEST) - part(SLOWEST)) }]} />
        {rate === null ? null : <View style={[styles.needle, { left: share(part(rate)) }]} />}
      </View>
      <Text style={words.label}>{AID.goal}</Text>
    </Room>
  );
}

const styles = StyleSheet.create({
  told: { flexDirection: 'row', alignItems: 'center', gap: 16, marginTop: -18, minHeight: 92 },
  rate: { fontSize: 84, lineHeight: 92, fontWeight: '200', color: ink.title, fontVariant: ['tabular-nums'], letterSpacing: -1 },
  gauge: { height: 34, overflow: 'hidden' },
  good: { position: 'absolute', top: 5, bottom: 5, borderRadius: 8, opacity: 0.62 },
  needle: { position: 'absolute', top: 0, bottom: 0, width: 3, marginLeft: -1.5, backgroundColor: ink.title },
});
