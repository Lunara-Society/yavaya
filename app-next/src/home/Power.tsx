import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { failed } from '../alerts/health';
import { createMeterScene } from '../engine/meterScene';
import { Stage3D } from '../engine/Stage3D';
import { press, tap, useStill } from '../hub/feel';
import { Icon } from '../hub/icons';
import { Choice, Dial, Field, Heading, Note, Opens, Quiet, Rise, Room, Switch, styles as kit } from '../hub/kit';
import { ink, obsidian, recess, words } from '../hub/material';
import { useTown } from '../hub/PlaceField';
import type { ToolProps } from '../hub/registry';
import { useScene } from '../hub/useScene';
import { useLocal } from '../local/store';
import { COUNTRIES } from '../salud/emergencyNumbers';
import { amountOf } from '../work/moneyFacts';
import { APPLIANCES, COMMON, POWER as W, PRICES, type Appliance, type ApplianceId } from '../words/power';
import { against, applianceOf, bestIdeas, cost, priceFrom, rowsOf, totalOf, wattsOf, type House, type Row } from './powerFacts';

/** "¿Qué gasta tanta luz?": what is in the house, what each thing costs in a month, and what changes when it is used another way. */
type Saved = { house: House; country: string | null; paid: string; used: string };
const START: Saved = { house: Object.fromEntries(COMMON.map((id) => [id, applianceOf(id).start])), country: null, paid: '', used: '' };
/** The grid: three across, and three rows before asking for more, so the meter stays in view. */
const EDGES = 36;
const GAP = 9;
const ACROSS = 3;
const FIRST = 9;
const NEARBY = COUNTRIES.filter(({ code }) => code in PRICES).map(({ code, name }) => ({ value: code, label: name }));

export function Power({ onBack }: ToolProps) {
  const [town] = useTown();
  const [saved, setSaved] = useLocal<Saved>('casa-luz', START);
  const [trying, setTrying] = useState<readonly string[]>([]);
  const [open, setOpen] = useState<ApplianceId | null>(null);
  const [all, setAll] = useState(false);
  const { width } = useWindowDimensions();
  const tile = (width - EDGES - GAP * (ACROSS - 1)) / ACROSS;
  const change = (part: Partial<Saved>) => setSaved((before) => ({ ...before, ...part }));
  const { house } = saved;
  const country = saved.country ?? town?.code.split('.')[1] ?? null;
  const known = country ? PRICES[country] : undefined;
  const [paid, used] = [amountOf(saved.paid), amountOf(saved.used)];
  const own = priceFrom(paid, used);
  const price = own ?? known?.price ?? null;
  const currency = known?.currency ?? 'USD';
  const said = (kwh: number) => (price === null ? null : cost(kwh * price, currency));

  const rows = useMemo(() => rowsOf(house, trying), [house, trying]);
  const total = totalOf(rows);
  const before = useMemo(() => totalOf(rowsOf(house, [])), [house]);
  const ideas = useMemo(() => bestIdeas(house), [house]);
  const watts = wattsOf(house);

  const toggle = ({ id, start }: Appliance) => {
    tap();
    const { [id]: had, ...others } = house;
    change({ house: had === undefined ? { ...house, [id]: start } : others });
  };
  return (
    <Room title={W.title} line={W.line} onBack={onBack}
      stage={<Meter kwh={Math.round(total)} watts={watts} turning={before > 0 ? (watts * total) / before : 0} cost={said(total)} />}>
      <View>
        <Text style={[words.label, styles.label]}>{W.grid}</Text>
        <View style={styles.grid}>
          {APPLIANCES.filter(({ id }, i) => all || i < FIRST || house[id] !== undefined).map((appliance) => <Tile key={appliance.id} width={tile} appliance={appliance} on={house[appliance.id] !== undefined} onPress={() => toggle(appliance)} />)}
        </View>
      </View>
      {all ? null : <Quiet label={W.more} icon="plus" onPress={() => setAll(true)} />}
      {price === null ? <Choice label={W.country} options={NEARBY} value={country} onChange={(code) => change({ country: code })} /> : null}
      {rows.length > 0 ? <Heading>{W.first}</Heading> : null}
      {rows.map((row) => (
        <Bar key={row.appliance.id} row={row} top={rows[0]!.kwh} total={total} cost={said(row.kwh)} open={open === row.appliance.id}
          onPress={() => { press(); setOpen(open === row.appliance.id ? null : row.appliance.id); }} onChange={(amount) => change({ house: { ...house, [row.appliance.id]: amount } })} />
      ))}
      {ideas.length > 0 ? <Heading>{W.ideas}</Heading> : null}
      {ideas.map(({ idea, kwh }, order) => (
        <Rise key={idea.id} order={order}>
          <Switch label={idea.say} hint={[W.saves(said(kwh) ?? `${Math.round(kwh)} kWh`), idea.why].filter(Boolean).join('. ')} value={trying.includes(idea.id)}
            onChange={(on) => setTrying(on ? [...trying, idea.id] : trying.filter((id) => id !== idea.id))} />
        </Rise>
      ))}
      <Heading>{W.price}</Heading>
      {price === null || own ? null : <Text style={words.soft}>{W.perKwh(cost(price, currency), known!.from)}</Text>}
      <Opens label={W.bill} icon="page" shut={!saved.paid && !saved.used}>
        <Heading>{W.bill}</Heading>
        <Field label={W.paid} value={saved.paid} placeholder={W.paidHint} keyboardType="decimal-pad" maxLength={12} onChangeText={(text) => change({ paid: text })} />
        <Field label={W.used} value={saved.used} placeholder={W.usedHint} keyboardType="decimal-pad" maxLength={8} onChangeText={(text) => change({ used: text })} />
        {own ? <Note>{`${W.yours(cost(own, currency))} ${verdict(before, used)}`}</Note> : null}
        <Choice label={W.country} options={NEARBY} value={country} onChange={(code) => change({ country: code })} />
      </Opens>
      <Opens label={W.leak} icon="search"><Leak /></Opens>
      <Text style={words.label}>{W.fair}</Text>
    </Room>
  );
}

function verdict(total: number, used: number): string {
  const { kind, by } = against(total, used);
  if (kind === 'over') return W.over(by);
  return kind === 'under' ? W.under(by) : W.close;
}

/** Something there may be at home. Lit, it is; pressed again, it is not. */
function Tile({ appliance, on, width, onPress }: { appliance: Appliance; on: boolean; width: number; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="switch" accessibilityState={{ checked: on }} accessibilityLabel={appliance.name} onPress={onPress} style={({ pressed }) => [on ? obsidian : recess, styles.tile, { width }, pressed && kit.dim]}>
      <Icon name={appliance.icon} size={30} tint={on ? '#FFC860' : '#6D7483'} weight={on ? 1.8 : 1.5} />
      <Text style={[words.label, styles.name, on && styles.nameOn]}>{appliance.name}</Text>
      <View style={[styles.lamp, on && styles.lampOn]} />
    </Pressable>
  );
}

type BarProps = { row: Row; top: number; total: number; cost: string | null; open: boolean; onPress: () => void; onChange: (amount: number) => void };
function Bar({ row: { appliance, amount, kwh }, top, total, cost: said, open, onPress, onChange }: BarProps) {
  const { name, use, min, max, step } = appliance;
  const fixed = use === 'always';
  return (
    <View style={styles.row}>
      <Pressable accessibilityRole="button" accessibilityLabel={fixed ? name : W.change(name)} accessibilityState={{ expanded: open }} disabled={fixed} onPress={onPress} style={({ pressed }) => [styles.row, pressed && kit.dim]}>
        <View style={styles.line}>
          <Text style={[words.body, kit.grow]}>{name}</Text>
          <Text style={[words.heading, kit.tabular]}>{said ?? `${Math.round(kwh)} kWh`}</Text>
        </View>
        <View style={styles.track}><View style={[styles.fill, { width: `${top > 0 ? Math.max(2, (kwh / top) * 100) : 0}%` }]} /></View>
        <View style={styles.line}>
          <Text style={[words.label, kit.grow]}>{W.uses[use](amount)}</Text>
          <Text style={words.label}>{total > 0 ? W.share(Math.round((kwh / total) * 100)) : ''}</Text>
          {fixed ? null : <Icon name="pen" size={15} tint={ink.gold} />}
        </View>
      </Pressable>
      {open && !fixed ? <Dial label={name} min={min} max={max} step={step} value={amount} onChange={onChange} show={W.uses[use]} /> : null}
    </View>
  );
}

function Leak() {
  return (
    <View style={styles.leak}>
      <Heading>{W.leak}</Heading>
      {W.leakSteps.map((step, i) => <View key={step} style={styles.step}><Text style={[words.heading, styles.count]}>{i + 1}</Text><Text style={[words.body, kit.grow]}>{step}</Text></View>)}
      <Note tone="warn">{W.leakThen}</Note>
    </View>
  );
}

const DIGITS = 4;
const NARROW = 390;
/** The meter, the kilowatts on its counter, and beside it what they cost. */
function Meter({ kwh, watts, turning, cost: said }: { kwh: number; watts: number; turning: number; cost: string | null }) {
  const { width } = useWindowDimensions();
  const still = useStill();
  const { scene, make, stir } = useScene(createMeterScene, (made) => made.draw(turning), [turning]);
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={W.scene(kwh, watts)} style={[styles.stage, { width: width - EDGES }]}>
      <Stage3D make={make} scene={scene} active still={still} stir={stir} onFail={(error) => failed(error, 'meter')} style={StyleSheet.absoluteFill} />
      <View style={styles.counter} pointerEvents="none">{[...String(kwh).padStart(DIGITS, '0')].map((digit, i) => <Text key={i} style={styles.digit}>{digit}</Text>)}</View>
      <View style={styles.beside} pointerEvents="none">
        <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.amount, width < NARROW && styles.amountSmall]}>{said ?? kwh}</Text>
        <Text style={words.soft}>{said ? W.month : W.unit}</Text>
        <Text style={[words.label, { color: ink.gold }]}>{watts > 0 ? W.all(watts.toLocaleString('es-NI')) : W.none}</Text>
      </View>
    </View>
  );
}

const HEIGHT = 204;
/** Where the counter's window is in the drawing (meterScene.ts), in parts of its height. */
const WINDOW = { x: 0.52, y: 0.302, width: 0.344, height: 0.088 };
const styles = StyleSheet.create({
  stage: { height: HEIGHT, borderRadius: 24, overflow: 'hidden', backgroundColor: '#0A0C11', boxShadow: 'inset 0 1px 0 rgba(255,231,186,0.2), 0 16px 28px rgba(0,0,0,0.5)' },
  counter: { position: 'absolute', left: (WINDOW.x - WINDOW.width / 2) * HEIGHT, top: (WINDOW.y - WINDOW.height / 2) * HEIGHT, width: WINDOW.width * HEIGHT, height: WINDOW.height * HEIGHT, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-evenly' },
  digit: { color: '#F4EBD6', fontSize: 14, lineHeight: 17, fontWeight: '700', fontVariant: ['tabular-nums'] },
  beside: { position: 'absolute', left: 210, right: 12, top: 0, bottom: 0, justifyContent: 'center', gap: 3 },
  amount: { color: ink.title, fontFamily: 'serif', fontSize: 34, lineHeight: 42, fontVariant: ['tabular-nums'] },
  amountSmall: { fontSize: 26, lineHeight: 34 },
  label: { marginBottom: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  tile: { minHeight: 96, borderRadius: 18, alignItems: 'center', justifyContent: 'center', gap: 7, paddingHorizontal: 6, paddingTop: 12, paddingBottom: 14 },
  name: { textAlign: 'center', lineHeight: 16 },
  nameOn: { color: ink.title },
  lamp: { position: 'absolute', bottom: 6, width: 22, height: 3, borderRadius: 2, backgroundColor: '#1B202A' },
  lampOn: { backgroundColor: ink.gold },
  row: { gap: 7 },
  line: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  track: { height: 7, borderRadius: 4, backgroundColor: '#171C26', overflow: 'hidden' },
  fill: { height: 7, borderRadius: 4, backgroundColor: ink.gold },
  leak: { gap: 12 },
  step: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  count: { width: 20, textAlign: 'center', color: ink.gold },
});
