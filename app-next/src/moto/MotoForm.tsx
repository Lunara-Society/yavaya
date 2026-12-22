import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { createMotoScene } from '../engine/motoScene';
import { done, useStill } from '../hub/feel';
import { Choice, Dial, Field, Gold, Note, Rise, Room } from '../hub/kit';
import { words } from '../hub/material';
import { useScene } from '../hub/useScene';
import { MOTO as W } from '../words/moto';
import { nameOf, PAINTS, type Bike } from './bikes';
import { kmOn, type Model } from './motoFacts';
import { MotoStage } from './MotoStage';
import { Odometer } from './Odometer';
import { PaintChips } from './PaintChips';

/** Which one it is. The motorcycle above is painted as its colour is chosen. */
const MODELS = Object.entries(W.models) as [Model, string][];
const WEEK = { min: 20, max: 1500, step: 20, start: 200 };
const RIDDEN_DAYS = 6;
const SHOWN_S = 1.8;

export const newBike = (today: string): Bike => ({
  id: String(Date.now()), name: '', model: 'xr', paint: 'red', reading: { km: 0, on: today }, counts: true, week: WEEK.start, done: [], own: {}, wrong: [], without: [], tell: false, fills: [], walked: null,
});

export function MotoForm({ start, isNew, today, onSave, onBack }: { start: Bike; isNew: boolean; today: string; onSave: (bike: Bike) => void; onBack: () => void }) {
  const [bike, setBike] = useState(start);
  const [km, setKm] = useState(() => kmOn(start, today));
  const still = useStill();
  const change = (part: Partial<Bike>) => setBike((before) => ({ ...before, ...part }));
  const { scene, make, stir } = useScene(createMotoScene, (moto) => moto.paint(PAINTS[bike.paint].light), [bike.paint]);
  // It rides a little when it is told how much it rides.
  const { week, counts, model, paint, name } = bike;
  useEffect(() => { if (!still && week !== start.week) scene.current?.ride(SHOWN_S); }, [scene, start.week, still, week]);
  const save = () => {
    done();
    // Only what was really read is a reading: somebody who changes its colour has not looked at the counter.
    const read = isNew || km !== kmOn(start, today) || counts !== start.counts;
    onSave({ ...bike, name: name.trim(), reading: read ? { km: counts ? km : 0, on: today } : start.reading });
  };
  return (
    <Room title={isNew ? W.title : nameOf(start)} line={isNew ? W.lineNew : undefined} onBack={onBack} footer={<Gold label={W.keep} icon="check" onPress={save} />}
      stage={<MotoStage make={make} scene={scene} active still={still} stir={stir} label={W.scene(nameOf(bike))} />}>
      <Choice label={W.model} options={MODELS.map(([value, label]) => ({ value, label }))} value={model} onChange={(next) => change({ model: next })} />
      {model === 'other' ? <Rise><Note>{W.modelOther}</Note></Rise> : null}
      <PaintChips value={paint} onChange={(next) => change({ paint: next })} />
      <Choice label={W.counts} options={[{ value: 'yes', label: W.countsYes }, { value: 'no', label: W.countsNo }]} value={counts ? 'yes' : 'no'} onChange={(answer) => change({ counts: answer === 'yes' })} />
      {counts ? <View style={styles.counter}><Text style={[words.label, styles.middle]}>{W.turn}</Text><Odometer km={km} label={W.odometer} onSet={setKm} /></View> : <Note>{W.countsNoLine}</Note>}
      <View>
        <Dial label={W.week} min={WEEK.min} max={WEEK.max} step={WEEK.step} value={week} onChange={(next) => change({ week: next })} show={W.km} />
        <Text style={[words.label, styles.hint]}>{W.weekHint(week / RIDDEN_DAYS)}</Text>
      </View>
      <Field label={W.name} value={name} placeholder={W.namePlaceholder} maxLength={18} autoCapitalize="words" onChangeText={(text) => change({ name: text })} />
    </Room>
  );
}

const styles = StyleSheet.create({
  counter: { gap: 12 },
  middle: { textAlign: 'center' },
  hint: { marginTop: 6 },
});
