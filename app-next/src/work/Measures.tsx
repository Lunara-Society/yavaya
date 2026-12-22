import { useState } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { createFieldScene } from '../engine/fieldScene';
import { useStill } from '../hub/feel';
import { Choice, Dial, Note, Room, Slab, styles as kit } from '../hub/kit';
import { ink, words } from '../hub/material';
import type { ToolProps } from '../hub/registry';
import { Turntable } from '../hub/Turntable';
import { useScene } from '../hub/useScene';
import { MEASURES as W } from '../words/districts';
import { MANZANA, figure, landRows, weightRows, yieldRows } from './measuresFacts';

/** "Mis medidas": manzanas, quintales and what they are elsewhere, with the land drawn beside the one field everybody has walked. */
type Kind = 'land' | 'weight' | 'yield';

export function Measures({ onBack }: ToolProps) {
  const { width } = useWindowDimensions();
  const still = useStill();
  const [kind, setKind] = useState<Kind>('land');
  const [land, setLand] = useState(1);
  const [weight, setWeight] = useState(10);
  const [grown, setGrown] = useState(20);
  const { scene, make, stir } = useScene(createFieldScene, (field) => field.setArea(land * MANZANA), [land]);
  const rows = { land: landRows(land), weight: weightRows(weight), yield: yieldRows(grown) }[kind];
  return (
    <Room title={W.title} line={W.line} onBack={onBack}
      stage={<View style={styles.stage}><Turntable make={make} scene={scene} height={width * 0.68} active still={still} stir={stir} label={W.scene} /></View>}>
      <Choice options={(['land', 'weight', 'yield'] as const).map((value) => ({ value, label: W.kinds[value]! }))} value={kind} onChange={setKind} />
      {kind === 'land' ? <Dial label={W.land} min={0.25} max={20} step={0.25} value={land} onChange={setLand} show={W.manzanas} /> : null}
      {kind === 'weight' ? <Dial label={W.weight} min={1} max={200} value={weight} onChange={setWeight} show={W.quintals} /> : null}
      {kind === 'yield' ? <Dial label={W.yield} min={1} max={150} value={grown} onChange={setGrown} show={W.yields} /> : null}
      <Slab>
        <Text style={words.label}>{W.equals}</Text>
        {rows.map((row) => <View key={row.name} style={styles.row}><Text style={[words.soft, kit.grow]}>{row.name}</Text><Text style={styles.value}>{figure(row.value)} {row.unit}</Text></View>)}
      </Slab>
      <Note>{W.note}</Note>
    </Room>
  );
}

const styles = StyleSheet.create({
  stage: { marginHorizontal: -18 },
  row: { flexDirection: 'row', alignItems: 'baseline', gap: 12, paddingVertical: 6 },
  value: { fontSize: 24, lineHeight: 30, color: ink.title, fontVariant: ['tabular-nums'] },
});
