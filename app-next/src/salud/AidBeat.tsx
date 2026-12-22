import { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { BREATHS, PUSHES, type Beat } from '../engine/rhythm';
import { done } from '../hub/feel';
import { ink, words } from '../hub/material';
import { useNow } from '../hub/steps';
import { clock } from '../hub/clock';
import type { Voice } from '../hub/voice';
import { AID } from '../words/aid';
import {  } from './aidFacts';
import { useArrival } from './AidParts';

/** A chest that is being pushed: the count, for how long, and when to change places. */
const MS = 1000;
/** The guidelines: whoever pushes is relieved every two minutes. */
const TURN_S = 120;
const TOLD_S = 12;

/** For how long, and whether it is time for somebody else to push. */
export function useRelief(on: boolean, loud: boolean, say: Voice['say']): { gone: number; change: boolean } {
  const began = useRef(0);
  if (on && began.current === 0) began.current = Date.now();
  if (!on) began.current = 0;
  const now = useNow(on);
  const gone = on ? Math.max(0, (now - began.current) / MS) : 0;
  const turns = Math.floor(gone / TURN_S);
  useEffect(() => {
    if (turns === 0) return;
    done();
    if (loud) say(AID.swap);
  }, [loud, say, turns]);
  return { gone, change: turns > 0 && gone % TURN_S < TOLD_S };
}

/** Read from where one kneels, a metre away: the number, and how long it has been. */
export function BeatCount({ beat, breaths, gone, change }: { beat: Beat | null; breaths: boolean; gone: number; change: boolean }) {
  const air = beat?.kind === 'breathe';
  return (
    <View accessibilityRole="timer">
      {breaths ? (
        <View style={styles.count}>
          <Text style={[styles.number, air && { color: ink.gold }]} maxFontSizeMultiplier={1.1}>{beat && 'count' in beat ? beat.count : ''}</Text>
          <View>
            {air ? <Text style={[words.heading, { color: ink.gold }]}>{AID.breathe}</Text> : null}
            <Text style={words.soft}>{AID.of(air ? BREATHS : PUSHES)}</Text>
          </View>
          <Text style={[styles.gone, styles.right]} maxFontSizeMultiplier={1.1}>{clock(gone)}</Text>
        </View>
      ) : (
        <View style={styles.count}><Text style={styles.number} maxFontSizeMultiplier={1.1}>{clock(gone)}</Text></View>
      )}
      <Swap on={change} />
    </View>
  );
}

function Swap({ on }: { on: boolean }) {
  const at = useArrival(on);
  if (!on) return null;
  return (
    <Animated.View style={[styles.swap, { opacity: at }]} accessibilityLiveRegion="assertive">
      <Text style={words.heading}>{AID.swap}</Text>
      <Text style={words.soft}>{AID.swapLine}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  count: { flexDirection: 'row', alignItems: 'baseline', gap: 9, marginTop: -26 },
  right: { flex: 1, textAlign: 'right' },
  number: { fontSize: 84, lineHeight: 92, fontWeight: '200', color: ink.title, fontVariant: ['tabular-nums'], letterSpacing: -1 },
  gone: { fontSize: 32, lineHeight: 38, fontWeight: '300', color: ink.soft, fontVariant: ['tabular-nums'] },
  swap: { borderLeftWidth: 2, borderLeftColor: ink.gold, paddingLeft: 14, paddingVertical: 6 },
});
