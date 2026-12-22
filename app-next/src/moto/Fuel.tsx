import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { dateOf } from '../animals/petFacts';
import { done, wrong } from '../hub/feel';
import { Icon } from '../hub/icons';
import { Choice, Dial, Field, Gold, Heading, Note, Opens, Rise, Room, Switch, styles as kit } from '../hub/kit';
import { ink, words } from '../hub/material';
import { useTown } from '../hub/PlaceField';
import { amountOf, money } from '../work/moneyFacts';
import { MOTO as W } from '../words/moto';
import type { Bike } from './bikes';
import { burntOf, kmOn, unitOf, type Fill, type Unit } from './motoFacts';
import { Odometer } from './Odometer';

/** Petrol: what was put in and at how many kilometres, and from there what each kilometre costs. */
const TRIP = { min: 1, max: 60, start: 5 };
const UNITS = (['litre', 'gallon'] as const).map((value) => ({ value, label: W.units[value] }));
/** Money with its cents: a kilometre costs less than one of anything. */
const SMALL = 10;
export const exact = (value: number, currency: string): string => (value >= SMALL ? money(value, currency) : `${money(0, currency).replace('0', '')}${value.toLocaleString('es-NI', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);

export function Fuel({ bike, today, onChange, onBack }: { bike: Bike; today: string; onChange: (part: Partial<Bike>) => void; onBack: () => void }) {
  const [town] = useTown();
  const currency = town?.currency ?? 'USD';
  const [unit, setUnit] = useState<Unit>(() => unitOf(town?.code.split('.')[1] ?? null));
  const [paid, setPaid] = useState('');
  const [volume, setVolume] = useState('');
  const [km, setKm] = useState(() => kmOn(bike, today));
  const [problem, setProblem] = useState<string | null>(null);
  const [trip, setTrip] = useState(TRIP.start);
  const [back, setBack] = useState(true);
  const burnt = useMemo(() => burntOf(bike.fills, unit), [bike.fills, unit]);
  const now = dateOf(today);
  const note = () => {
    const amount = amountOf(paid);
    if (amount <= 0) { wrong(); return setProblem(W.needPaid); }
    done();
    const fill: Fill = { id: String(Date.now()), on: today, km, paid: amount, volume: amountOf(volume) };
    // Whoever is at the pump has just read the counter.
    onChange({ fills: [...bike.fills, fill], ...(bike.counts && km !== kmOn(bike, today) ? { reading: { km, on: today } } : {}) });
    setPaid('');
    return setVolume('');
  };
  const forget = (id: string) => onChange({ fills: bike.fills.filter((fill) => fill.id !== id) });
  return (
    <Room title={W.fuel} onBack={onBack} footer={<Gold label={W.noteFill} icon="check" onPress={note} />}>
      {burnt ? (
        <Rise style={styles.result}>
          <Text style={words.label}>{W.perKm}</Text>
          <Text style={styles.number}>{exact(burnt.perKm, currency)}</Text>
          <Text style={words.soft}>{[burnt.perUnit ? W.runs(burnt.perUnit, unit) : '', W.perKmOnly].filter(Boolean).join(' ')}</Text>
          {burnt.odd ? <Note tone="warn">{W.odd}</Note> : null}
          {burnt.sure || burnt.odd ? null : <Text style={words.label}>{W.roughFuel(burnt.times)}</Text>}
        </Rise>
      ) : <Text style={words.soft}>{[W.fuelStart, W.fuelOnce, W.fuelNear][Math.min(2, bike.fills.length)]}</Text>}
      {burnt ? (
        <View style={styles.trip}>
          <Dial label={W.trip} min={TRIP.min} max={TRIP.max} value={trip} onChange={setTrip} show={W.km} />
          <Switch label={W.tripBack} value={back} onChange={setBack} />
          <Text style={words.body}>{W.tripCost(exact(burnt.perKm * trip * (back ? 2 : 1), currency))}</Text>
        </View>
      ) : null}
      <Heading>{W.fill}</Heading>
      <Field label={W.paid} value={paid} keyboardType="decimal-pad" maxLength={10} error={problem} onChangeText={(text) => { setProblem(null); setPaid(text); }} />
      <Field label={W.volume[unit]} value={volume} keyboardType="decimal-pad" maxLength={6} onChangeText={setVolume} />
      <Choice label={W.unit} options={UNITS} value={unit} onChange={setUnit} />
      <View style={styles.counter}><Text style={[words.label, styles.middle]}>{bike.counts ? W.turn : W.sinceHere}</Text><Odometer km={km} label={W.odometer} onSet={bike.counts ? setKm : undefined} /></View>
      {bike.fills.length ? (
        <Opens label={W.fills(bike.fills.length)} icon="book">
          {[...bike.fills].reverse().map((fill) => (
            <View key={fill.id} style={styles.fill}>
              <Text style={[words.body, kit.grow]}>{exact(fill.paid, currency)}</Text>
              <Text style={[words.soft, kit.tabular]}>{W.hadLine(dateOf(fill.on), now, fill.km)}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel={W.forgetFill(dateOf(fill.on), now)} hitSlop={12} onPress={() => forget(fill.id)}><Icon name="close" size={18} tint={ink.soft} /></Pressable>
            </View>
          ))}
        </Opens>
      ) : null}
    </Room>
  );
}

const styles = StyleSheet.create({
  result: { alignItems: 'center', gap: 6 },
  number: { fontSize: 60, lineHeight: 70, fontWeight: '200', color: ink.title, fontVariant: ['tabular-nums'] },
  trip: { gap: 10 },
  counter: { gap: 12 },
  middle: { textAlign: 'center' },
  fill: { flexDirection: 'row', alignItems: 'center', gap: 14 },
});
