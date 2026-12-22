import { useState } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { createColumnsScene, type Part } from '../engine/columnsScene';
import { done, useStill, wrong } from '../hub/feel';
import { Follow, Tag } from '../hub/Follow';
import { Choice, Dial, Field, Gold, Heading, Note, Quiet, Room, Slab, Sure, styles as kit } from '../hub/kit';
import { ink, words } from '../hub/material';
import { sharePdf } from '../hub/paper';
import { useTown } from '../hub/PlaceField';
import type { ToolProps } from '../hub/registry';
import { Turntable } from '../hub/Turntable';
import { useScene } from '../hub/useScene';
import { useLocal } from '../local/store';
import { HARVEST as W, MEASURES } from '../words/districts';
import { H } from '../words/hubs';
import { accountsHtml } from './documents';
import { figure } from './measuresFacts';
import { amountOf, balance, money, type Crop, type Entry } from './moneyFacts';

/** "Cuaderno de cosecha": what a crop took and what it gave, as two columns that grow with every note. */
const idFor = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
const today = () => new Date().toLocaleDateString('es-NI', { day: 'numeric', month: 'short', year: 'numeric' });

export function Harvest({ onBack, open }: ToolProps) {
  const [crops, setCrops] = useLocal<Crop[]>('siembras', []);
  const [chosen, setChosen] = useState<string | null>(crops[0]?.id ?? null);
  const [adding, setAdding] = useState(crops.length === 0);
  const crop = crops.find((item) => item.id === chosen) ?? null;
  const change = (next: Crop) => setCrops((before) => before.map((item) => (item.id === next.id ? next : item)));
  if (adding || !crop) {
    return <NewCrop onBack={crops.length ? () => setAdding(false) : onBack} onSave={(next) => { setCrops((before) => [next, ...before]); setChosen(next.id); setAdding(false); }} />;
  }
  return (
    <CropBook key={crop.id} crop={crop} onBack={onBack} change={change} open={open} remove={() => { setCrops((before) => before.filter((item) => item.id !== crop.id)); setChosen(null); }}
      others={(
        <>
          {crops.length > 1 ? <Choice label={W.crops} options={crops.map((item) => ({ value: item.id, label: item.name }))} value={crop.id} onChange={setChosen} /> : null}
          <Quiet label={W.add} icon="sprout" onPress={() => setAdding(true)} />
        </>
      )} />
  );
}

function NewCrop({ onBack, onSave }: { onBack: () => void; onSave: (crop: Crop) => void }) {
  const [name, setName] = useState('');
  const [size, setSize] = useState(1);
  const save = () => { if (!name.trim()) return wrong(); done(); onSave({ id: idFor(), name: name.trim(), manzanas: size, entries: [] }); };
  return (
    <Room title={W.title} line={W.line} onBack={onBack} footer={<Gold label={W.save} disabled={!name.trim()} onPress={save} />}>
      <Field label={W.name} value={name} placeholder={W.namePlaceholder} maxLength={60} onChangeText={setName} />
      <Dial label={W.size} min={0.25} max={50} step={0.25} value={size} onChange={setSize} show={MEASURES.manzanas} />
    </Room>
  );
}

function CropBook({ crop, others, onBack, change, remove, open }: { crop: Crop; others: React.ReactNode; onBack: () => void; change: (crop: Crop) => void; remove: () => void; open: ToolProps['open'] }) {
  const { width } = useWindowDimensions();
  const still = useStill();
  const [town] = useTown();
  const currency = town?.currency ?? 'USD';
  const now = balance(crop);
  const back = Math.min(now.spent, now.sold);
  const columns: Part[][] = [[{ key: 'spent', value: now.spent, kind: 'stone' }], [{ key: 'back', value: back, kind: 'clay' }, { key: 'gain', value: Math.max(0, now.left), kind: 'gold' }]];
  const { scene, make, stir } = useScene(createColumnsScene, (stage) => stage.setColumns(columns), [now.spent, now.sold]);
  const height = width * 0.74;
  const empty = now.spent === 0 && now.sold === 0;
  const tags = [[0, 0, W.parts.spent, now.spent], [1, 0, W.parts.back, back], [1, 1, W.parts.gain, Math.max(0, now.left)]] as const;
  const [kind, setKind] = useState<Entry['kind']>('spent');
  const pdf = () => sharePdf(accountsHtml(crop.name, MEASURES.manzanas(crop.manzanas), [[W.parts.spent!, money(now.spent, currency)], [W.sold, money(now.sold, currency)], [now.left >= 0 ? W.left : W.missing, money(Math.abs(now.left), currency)]], crop.entries.map((entry) => [entry.day, `${entry.kind === 'spent' ? W.spent : W.sold}: ${entry.what}${entry.quintals ? ` (${figure(entry.quintals)} qq)` : ''}`, money(entry.amount, currency)] as const)), crop.name);
  return (
    <Room title={crop.name} line={MEASURES.manzanas(crop.manzanas)} onBack={onBack}
      stage={empty ? undefined : (
        <View style={styles.stage}>
          <Turntable make={make} scene={scene} height={height} active still={still} stir={stir} label={W.scene} />
          {tags.map(([column, part, name, value]) => (value > 0 ? (
            <Follow key={name} where={() => scene.current?.anchor(column, part, column === 0 ? 'left' : 'right') ?? null} width={width} height={height} active>
              <Tag side={column === 0 ? 'left' : 'right'} label={name!} amount={money(value, currency)} golden={name === W.parts.gain} />
            </Follow>
          ) : null))}
        </View>
      )}>
      {empty ? null : (
        <View>
          <Text style={words.label}>{now.left >= 0 ? W.left : W.missing}</Text>
          <Text style={[styles.left, now.left < 0 && { color: ink.ember }]}>{money(Math.abs(now.left), currency)}</Text>
          {now.costPerQuintal !== null ? <Text style={words.soft}>{W.perQuintal(money(now.costPerQuintal, currency))}</Text> : null}
          {now.quintalsPerManzana !== null ? <Text style={words.soft}>{W.perManzana(figure(now.quintalsPerManzana))}</Text> : null}
        </View>
      )}
      <Choice options={[{ value: 'spent' as const, label: W.spent }, { value: 'sold' as const, label: W.sold }]} value={kind} onChange={setKind} />
      <NewEntry key={kind} kind={kind} onAdd={(entry) => { done(); change({ ...crop, entries: [entry, ...crop.entries] }); }} />
      <Heading>{W.history}</Heading>
      {crop.entries.length === 0 ? <Note>{W.none}</Note> : null}
      {crop.entries.map((entry) => (
        <View key={entry.id} style={kit.fact}>
          <View style={kit.grow}><Text style={words.body}>{entry.what}</Text><Text style={words.label}>{[entry.day, entry.quintals ? `${figure(entry.quintals)} qq` : ''].filter(Boolean).join(' · ')}</Text></View>
          <Text style={[words.body, kit.tabular, { color: entry.kind === 'sold' ? ink.gold : ink.text }]}>{entry.kind === 'sold' ? '+ ' : '− '}{money(entry.amount, currency)}</Text>
          <Quiet label={W.remove} onPress={() => change({ ...crop, entries: crop.entries.filter((item) => item.id !== entry.id) })} />
        </View>
      ))}
      {crop.entries.length ? <Quiet label={W.pdf} icon="page" onPress={() => void pdf()} /> : null}
      <Quiet label={W.sell} icon="tag" onPress={() => open('publishPost', 'campo')} />
      {others}
      <Sure label={W.removeCrop} ask={W.removeAsk} yes={H.yes} no={H.no} tone="warn" onYes={remove} />
    </Room>
  );
}

function NewEntry({ kind, onAdd }: { kind: Entry['kind']; onAdd: (entry: Entry) => void }) {
  const [what, setWhat] = useState('');
  const [amount, setAmount] = useState('');
  const [quintals, setQuintals] = useState('');
  const value = amountOf(amount);
  const add = () => { if (value <= 0) return wrong(); onAdd({ id: idFor(), kind, what: what.trim() || (kind === 'spent' ? W.spent : W.sold), amount: value, quintals: kind === 'sold' ? amountOf(quintals) : 0, day: today() }); setWhat(''); setAmount(''); setQuintals(''); };
  return (
    <Slab>
      {kind === 'spent' ? <Choice label={W.what} options={W.whatSpent.map((item) => ({ value: item, label: item }))} value={what || null} onChange={setWhat} /> : <Field label={W.buyer} value={what} maxLength={60} onChangeText={setWhat} />}
      <Field label={W.amount} value={amount} keyboardType="decimal-pad" onChangeText={setAmount} />
      {kind === 'sold' ? <Field label={W.quintals} value={quintals} keyboardType="decimal-pad" onChangeText={setQuintals} /> : null}
      <Gold label={W.note} icon="pen" disabled={value <= 0} onPress={add} />
    </Slab>
  );
}

const styles = StyleSheet.create({
  stage: { marginHorizontal: -18 },
  left: { fontSize: 46, lineHeight: 54, fontWeight: '200', color: ink.title, fontVariant: ['tabular-nums'] },
});
