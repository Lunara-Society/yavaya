import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { createRoomScene } from '../engine/roomScene';
import { useStill } from '../hub/feel';
import { Choice, Dial, Fact, Gold, Heading, Note, Quiet, Room, Slab, styles as kit } from '../hub/kit';
import { ink, words } from '../hub/material';
import { whatsapp } from '../hub/outside';
import type { ToolProps } from '../hub/registry';
import { Turntable } from '../hub/Turntable';
import { useScene } from '../hub/useScene';
import { useLocal } from '../local/store';
import { WORKS as W } from '../words/districts';
import { START, shopping, type Shopping, type Works as Measures } from './worksFacts';

/** "¿Cuánto material llevo?": the room rises to the measures that are dialled, and under it is the list to take to the hardware store. */
const ROWS: ReadonlyArray<keyof Shopping> = ['blocks', 'bags', 'sand', 'gravel', 'paint'];

/** "4x5x2.6", as somebody said it, within what the dials can show. */
const sizeFrom = (start: string): Partial<Measures> => {
  const [wide, long, high] = start.split('x').map(Number);
  const hold = (value: number | undefined, least: number, most: number) => (value && value > 0 ? Math.max(least, Math.min(most, value)) : undefined);
  return Object.fromEntries(Object.entries({ wide: hold(wide, 1, 15), long: hold(long, 1, 15), high: hold(high, 1, 4) }).filter(([, value]) => value !== undefined));
};

export function Works({ onBack, with: start }: ToolProps) {
  const { width } = useWindowDimensions();
  const still = useStill();
  const [works, setWorks] = useLocal<Measures>('obra', START);
  const [tuning, setTuning] = useState(false);
  useEffect(() => { if (start) setWorks((before) => ({ ...before, ...sizeFrom(start) })); }, [setWorks, start]);
  const change = (part: Partial<Measures>) => setWorks((before) => ({ ...before, ...part }));
  const list = useMemo(() => shopping(works), [works]);
  const { scene, make, stir } = useScene(createRoomScene, (room) => room.build({ wide: works.wide, long: works.long, high: works.high, doors: works.doors, windows: works.windows, painted: works.coats > 0 }), [works.wide, works.long, works.high, works.doors, works.windows, works.coats > 0]);
  const rows = ROWS.filter((key) => list[key] > 0).map((key) => ({ key, name: W.rows[key]!, value: `${list[key].toLocaleString('es-NI')} ${key === 'bags' ? `de ${works.bag} kg` : W.unit[key]}`.trim() }));
  const send = () => void whatsapp(W.words(rows.map((row) => `• ${row.name}: ${row.value}`), `${W.metres(works.wide)} por ${W.metres(works.long)}`));
  return (
    <Room title={W.title} line={W.line} onBack={onBack} footer={<Gold label={W.share} icon="share" onPress={send} />}
      stage={<View style={styles.stage}><Turntable make={make} scene={scene} height={width * 0.86} active still={still} stir={stir} label={W.scene} /></View>}>
      <Dial label={W.wide} min={1} max={15} step={0.1} value={works.wide} onChange={(wide) => change({ wide })} show={W.metres} />
      <Dial label={W.long} min={1} max={15} step={0.1} value={works.long} onChange={(long) => change({ long })} show={W.metres} />
      <Dial label={W.high} min={1} max={4} step={0.2} value={works.high} onChange={(high) => change({ high })} show={W.metres} />
      <View style={kit.pair}>
        <View style={kit.grow}><Dial label={W.doors} min={0} max={4} value={works.doors} onChange={(doors) => change({ doors })} /></View>
        <View style={kit.grow}><Dial label={W.windows} min={0} max={8} value={works.windows} onChange={(windows) => change({ windows })} /></View>
      </View>
      <Slab>
        <Text style={words.heading}>{W.buy}</Text>
        <Text style={words.label}>{W.area(list.wall, list.floor)}</Text>
        {rows.map((row) => <View key={row.key} style={styles.row}><Text style={[words.soft, kit.grow]}>{row.name}</Text><Text style={styles.value}>{row.value}</Text></View>)}
      </Slab>
      <Quiet label={W.tune} icon={tuning ? 'minus' : 'plus'} onPress={() => setTuning((now) => !now)} />
      {tuning ? (
        <>
          <Heading>{W.block}</Heading>
          <Choice options={(['15', '20'] as const).map((value) => ({ value, label: W.blocks[value]! }))} value={String(works.block) as '15' | '20'} onChange={(value) => change({ block: value === '20' ? 20 : 15 })} />
          <Dial label={W.floor} min={0} max={15} value={works.floor} onChange={(floor) => change({ floor })} show={W.cm} />
          <Dial label={W.paint} min={0} max={3} value={works.coats} onChange={(coats) => change({ coats })} show={W.coats} />
          <Dial label={W.perGallon} min={15} max={45} value={works.perGallon} onChange={(perGallon) => change({ perGallon })} show={W.square} />
          <Dial label={W.waste} min={0} max={20} value={works.waste} onChange={(waste) => change({ waste })} show={W.percent} />
        </>
      ) : null}
      <Note>{W.note}</Note>
    </Room>
  );
}

const styles = StyleSheet.create({
  stage: { marginHorizontal: -18 },
  row: { flexDirection: 'row', alignItems: 'baseline', gap: 12, paddingVertical: 5 },
  value: { fontSize: 22, lineHeight: 28, color: ink.title, fontVariant: ['tabular-nums'] },
});
