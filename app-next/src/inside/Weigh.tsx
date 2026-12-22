import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Choice, Dial, Field, Note, Rise, styles as kit } from '../hub/kit';
import { ink, words } from '../hub/material';
import { useTown } from '../hub/PlaceField';
import { useLocal } from '../local/store';
import { amountOf } from '../work/moneyFacts';
import { COMPLAIN, INSIDE as W } from '../words/inside';
import { daysLeft, roughly, SIZES, weigh, type Stand, type Unit, type Weighed } from './insideFacts';

/** "¿Cuánto gas tiene?": what a cylinder weighs, without what it weighs empty. The one on the screen fills up to there. */
type Saved = { why: 'new' | 'used'; size: number; unit: Unit; total: string; tare: string; days: number };
const START: Saved = { why: 'new', size: 25, unit: 'lb', total: '', tare: '', days: 15 };
const LONGEST = 90;
/** Until both numbers are written it looks as most do. */
const SOME = 0.62;

export function useWeighing() {
  const [town] = useTown();
  const [saved, setSaved] = useLocal<Saved>('adentro-gas', START);
  const [looking, setLooking] = useState<string | null>(null);
  const change = (part: Partial<Saved>) => setSaved((before) => ({ ...before, ...part }));
  const { why, size, unit, total, tare, days } = saved;
  const found = useMemo(() => weigh({ total: amountOf(total), tare: amountOf(tare), size, unit }), [size, tare, total, unit]);
  const fill = found && found.verdict !== 'odd' ? found.part : SOME;
  const stand = useMemo((): Stand => ({ pose: { open: 1, fill }, part: looking, glow: {}, run: 0 }), [fill, looking]);
  return {
    stand, title: W.weighTitle, line: W.weighLine, footer: undefined,
    body: (
      <>
        <Choice label={W.weighWhich} options={(['new', 'used'] as const).map((value) => ({ value, label: W.weighWhy[value] }))} value={why} onChange={(value) => change({ why: value })} />
        {why === 'new' ? <Text style={words.soft}>{W.ask}</Text> : null}
        <Choice label={W.size} options={SIZES.map((value) => ({ value: String(value), label: String(value) }))} value={String(size)} onChange={(value) => change({ size: Number(value) })} />
        <Choice label={W.unit} options={(['lb', 'kg'] as const).map((value) => ({ value, label: W.units[value] }))} value={unit} onChange={(value) => change({ unit: value })} />
        <View style={styles.pair}>
          <Field label={W.total} hint={W.totalHint} value={total} keyboardType="decimal-pad" maxLength={6} style={kit.grow} onChangeText={(text) => change({ total: text })} />
          <Field label={W.tare} hint={W.tareHint} value={tare} keyboardType="decimal-pad" maxLength={6} style={kit.grow} onFocus={() => setLooking('tare')} onBlur={() => setLooking(null)} onChangeText={(text) => change({ tare: text })} />
        </View>
        {found ? <Found found={found} saved={saved} country={town?.code.split('.')[1]} onDays={(value) => change({ days: value })} days={days} /> : null}
      </>
    ),
  };
}

function Found({ found, saved, country, days, onDays }: { found: Weighed; saved: Saved; country?: string; days: number; onDays: (days: number) => void }) {
  const { gas, part, missing, verdict } = found;
  if (verdict === 'odd') return <Note tone="warn">{W.odd}</Note>;
  const [amount, lacks] = [W.pounds(roughly(gas)), W.pounds(roughly(missing))];
  if (saved.why === 'used') {
    const lasts = daysLeft({ gas, size: saved.size, days });
    return (
      <Rise style={styles.found}>
        <Text style={words.heading}>{W.has(amount)}</Text>
        <Text style={words.body}>{W.remains(Math.round(part * 100))}</Text>
        <Dial label={W.since} min={1} max={LONGEST} value={days} onChange={onDays} show={W.days} />
        {lasts === null ? null : <Text style={words.body}>{W.lasts(lasts)}</Text>}
      </Rise>
    );
  }
  const complain = country ? COMPLAIN[country] : undefined;
  const says = { whole: W.whole, almost: W.almost(lacks), short: W.short(lacks) }[verdict];
  return (
    <Rise style={styles.found}>
      <Text style={words.heading}>{W.has(amount)}</Text>
      <Text style={[words.body, verdict === 'short' && { color: ink.ember }]}>{says}</Text>
      {verdict === 'short' ? <Note tone="warn">{complain ? W.complain(complain.who, complain.number) : W.complainAny}</Note> : null}
    </Rise>
  );
}

const styles = StyleSheet.create({ pair: { flexDirection: 'row', gap: 14 }, found: { gap: 10 } });
