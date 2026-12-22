import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { tap } from '../hub/feel';
import { Fact, Gold, Quiet, Rise } from '../hub/kit';
import { words } from '../hub/material';
import { INSIDE as W } from '../words/inside';
import { BUCKET_LITRES, ENOUGH, FORGOTTEN_MS, litresADay, rateOf, roughly, type Stand } from './insideFacts';

const MONTH = 30;
const YEAR = 365;
const MINUTE_S = 60;
/** "Contá las gotas": somebody taps along with their own tap, the one on the screen drips with it, and the water is added up. */
export function useDrops({ onFix }: { onFix: () => void }) {
  const [falls, setFalls] = useState<readonly number[]>([]);
  const [fell, setFell] = useState(0);
  const rate = rateOf(falls);
  const drop = () => {
    tap();
    const now = Date.now();
    setFell((n) => n + 1);
    setFalls((before) => (now - (before.at(-1) ?? now) > FORGOTTEN_MS ? [now] : [...before, now]));
  };
  // It drips by itself at the same pace only once the pace is known.
  const stand = useMemo((): Stand => ({ pose: { worn: 1, rate: rate === null ? 0 : rate / MINUTE_S, fell }, part: null, glow: {}, run: 0 }), [fell, rate]);
  const day = rate === null ? 0 : litresADay(rate);
  const left = ENOUGH - falls.length;
  return {
    stand, title: W.dropsTitle, line: rate === null ? W.dropsLine : W.perMinute(rate),
    footer: <Gold label={rate === null && falls.length > 0 && left > 0 ? `${W.drop} · ${W.more(left)}` : W.drop} icon="water" onPress={drop} />,
    body: rate === null ? null : (
      <>
        <Rise style={styles.day}><Text style={words.number}>{roughly(day)}</Text><Text style={words.soft}>{W.perDay}</Text></Rise>
        <View>
          <Fact name={W.month} value={W.litres(roughly(day * MONTH))} />
          <Fact name={W.buckets} value={roughly((day * MONTH) / BUCKET_LITRES)} />
          <Fact name={W.year} value={W.litres(roughly(day * YEAR))} />
        </View>
        <Quiet label={W.dropsFix} icon="wrench" onPress={onFix} />
        <Quiet label={W.dropsAgain} onPress={() => { setFalls([]); setFell(0); }} />
        <Text style={words.label}>{W.dropsFair}</Text>
      </>
    ),
  };
}

const styles = StyleSheet.create({ day: { flexDirection: 'row', alignItems: 'baseline', gap: 12 } });
