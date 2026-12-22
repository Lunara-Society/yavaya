import { useMemo } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { createColumnsScene, type Part } from '../engine/columnsScene';
import { useStill } from '../hub/feel';
import { Follow, Tag } from '../hub/Follow';
import { Dial, Field, Gold, Note, Room } from '../hub/kit';
import { ink, words } from '../hub/material';
import { useTown } from '../hub/PlaceField';
import type { ToolProps } from '../hub/registry';
import { Turntable } from '../hub/Turntable';
import { useScene } from '../hub/useScene';
import { useLocal } from '../local/store';
import { driver } from '../roxi/driver';
import { PRICE as W } from '../words/districts';
import { COSTING, amountOf, money, priceOne, round, type Costing } from './moneyFacts';

/** "¿A cuánto lo vendo?": what one costs, cut in stone, and in gold what stays with who made it. */
type Form = Omit<Costing, 'materials' | 'hourly' | 'other' | 'rival'> & { materials: string; hourly: string; other: string; rival: string };
const EMPTY: Form = { ...COSTING, materials: '', hourly: '', other: '', rival: '' };
/** Before there is a number, the column already says what a price is made of. */
const WHAT_IT_IS_MADE_OF: Part[] = [{ key: 'materials', value: 0.46, kind: 'stone' }, { key: 'work', value: 0.32, kind: 'clay' }, { key: 'gain', value: 0.22, kind: 'gold' }];

export function Price({ onBack }: ToolProps) {
  const { width } = useWindowDimensions();
  const still = useStill();
  const [town] = useTown();
  const [form, setForm] = useLocal<Form>('precio', EMPTY);
  const change = (part: Partial<Form>) => setForm((before) => ({ ...before, ...part }));
  const currency = town?.currency ?? 'USD';
  const rival = amountOf(form.rival);
  const priced = useMemo(() => priceOne({ ...form, materials: amountOf(form.materials), hourly: amountOf(form.hourly), other: amountOf(form.other), rival }), [form, rival]);
  const price = round(priced.price);
  const known = priced.cost > 0;
  const parts: Part[] = !known ? WHAT_IT_IS_MADE_OF : [
    { key: 'materials', value: priced.materials, kind: 'stone' }, { key: 'work', value: priced.work, kind: 'clay' }, { key: 'other', value: priced.other, kind: 'stone' },
    { key: 'gain', value: price - priced.cost, kind: 'gold' },
  ];
  const columns = rival > 0 ? [parts, [{ key: 'rival', value: rival, kind: 'stone' } as Part]] : [parts];
  const { scene, make, stir } = useScene(createColumnsScene, (stage) => stage.setColumns(columns), [known, priced.materials, priced.work, priced.other, price, rival]);
  const height = width * 0.86;
  // Beside another column its words go on the free side.
  const side = rival > 0 ? 'left' : 'right';
  const against = !known || rival <= 0 ? null : rival < priced.cost ? W.below : rival < price ? W.tight : W.room;
  return (
    <Room title={W.title} line={W.line} onBack={onBack}
      footer={known ? <Gold label={W.sell} icon="tag" onPress={() => driver.show({ kind: 'sell', fields: { price: String(price) } })} /> : undefined}
      stage={(
        <View style={styles.stage}>
          <Turntable make={make} scene={scene} height={height} active still={still} stir={stir} label={W.scene} />
          {parts.map((part, index) => (part.value > (known ? priced.price : 1) * 0.06 ? (
            <Follow key={part.key} where={() => scene.current?.anchor(0, index, side) ?? null} width={width} height={height} active>
              <Tag side={side} label={W.parts[part.key]!} amount={known ? money(part.value, currency) : undefined} golden={part.kind === 'gold'} />
            </Follow>
          ) : null))}
          {rival > 0 ? <Follow where={() => scene.current?.anchor(1, 0, 'right') ?? null} width={width} height={height} active><Tag side="right" label={W.parts.rival!} amount={money(rival, currency)} /></Follow> : null}
        </View>
      )}>
      {known ? (
        <View>
          <Text style={[words.label, styles.center]}>{W.each}</Text>
          <Text style={styles.price}>{money(price, currency)}</Text>
          {price - priced.price > 0.5 ? <Text style={[words.label, styles.center]}>{W.rounded(money(priced.price, currency))}</Text> : null}
        </View>
      ) : <Note>{W.start}</Note>}
      <Field label={W.materials} value={form.materials} keyboardType="decimal-pad" onChangeText={(materials) => change({ materials })} />
      <Dial label={W.units} min={1} max={200} value={form.units} onChange={(units) => change({ units })} show={W.unitsShow} />
      <Dial label={W.hours} min={0} max={80} step={0.5} value={form.hours} onChange={(hours) => change({ hours })} show={W.hoursShow} />
      <Field label={W.hourly} value={form.hourly} keyboardType="decimal-pad" onChangeText={(hourly) => change({ hourly })} />
      <Field label={W.other} value={form.other} keyboardType="decimal-pad" onChangeText={(other) => change({ other })} />
      <Dial label={W.gain} min={0} max={200} step={5} value={form.gain} onChange={(gain) => change({ gain })} show={(n) => `${n} %`} />
      <Field label={W.rival} value={form.rival} keyboardType="decimal-pad" onChangeText={(next) => change({ rival: next })} />
      {against ? <Note tone={against === W.below ? 'warn' : 'plain'}>{against}</Note> : null}
      {known && form.units > 1 ? <Note>{W.whole(money((price - priced.cost) * form.units, currency))}</Note> : null}
    </Room>
  );
}

const styles = StyleSheet.create({
  stage: { marginHorizontal: -18 },
  center: { textAlign: 'center' },
  price: { fontSize: 60, lineHeight: 70, fontWeight: '200', color: ink.title, textAlign: 'center', fontVariant: ['tabular-nums'] },
});
