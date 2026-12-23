import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { createFurnitureScene, DEEPER } from '../engine/furnitureScene';
import { Awake } from '../hub/Awake';
import { done, tap, useStill } from '../hub/feel';
import { Choice, Dial, Fact, Field, Gold, Heading, Note, Opens, Quiet, Rise, Room, Slab, Switch, styles as kit } from '../hub/kit';
import { ink, words } from '../hub/material';
import { whatsapp } from '../hub/outside';
import { useTown } from '../hub/PlaceField';
import type { ToolProps } from '../hub/registry';
import { VoiceKey } from '../hub/steps';
import { Turntable } from '../hub/Turntable';
import { useScene } from '../hub/useScene';
import { useVoice } from '../hub/voice';
import { useLocal } from '../local/store';
import { driver } from '../roxi/driver';
import { DOES, FURNITURE as W, KINDS, NAMES, ROLES, STEPS, wood, type Step } from '../words/furniture';
import { amountOf, money } from '../work/moneyFacts';
import { build, cutsOf, deepOf, letterOf, type Cut, type Kind, type Measures, type Piece, type Role } from './build';
import { Cuts } from './Cuts';
import { feetOf, inchesOf, planksFor, shopping } from './lumber';
import { needsMiddle, pullOf, seatsOf, shelfWith, weightOf, type Shelf } from './strength';

/**
 * "Hacé tu mueble": a bench, a table or a shelf that grows to the measures somebody dials, comes apart, bends under the weight
 * they mean to put on it, and is put together with them step by step. Out of it come the boards to buy, by the vara, and how to
 * cut them. Everything stays on the phone.
 */
const FIRST: Record<Kind, Measures> = {
  bench: { long: 120, high: 45, boards: 2, levels: 4, middle: false },
  table: { long: 150, high: 75, boards: 3, levels: 4, middle: false },
  shelf: { long: 80, high: 150, boards: 1, levels: 5, middle: false },
};
/** What the dials go between. */
const SIZES: Record<Kind, { long: readonly [number, number]; high: readonly [number, number] }> = {
  bench: { long: [60, 240], high: [35, 55] },
  table: { long: [80, 240], high: [60, 90] },
  shelf: { long: [50, 150], high: [90, 200] },
};
const STEP_CM = 5;
const START_KILOS = 20;
const STAGE = { wide: 0.94, of: 0.36, most: 380 };
const CM = 100;

/** "shelf.120x180", as somebody said it. */
function startOf(start: string | undefined): { kind: Kind; size: Partial<Measures> } | null {
  const [kind, size = ''] = (start ?? '').split('.');
  if (!KINDS.includes(kind as Kind)) return null;
  const [long, high] = size.split('x').map(Number);
  const within = (value: number | undefined, [least, most]: readonly [number, number]) => (value ? Math.max(least, Math.min(most, Math.round(value / STEP_CM) * STEP_CM)) : undefined);
  const limits = SIZES[kind as Kind];
  return { kind: kind as Kind, size: Object.fromEntries(Object.entries({ long: within(long, limits.long), high: within(high, limits.high) }).filter(([, value]) => value)) };
}
const pullText = (kilos: number) => `${kilos.toLocaleString('es-NI', { maximumFractionDigits: 1 })} kg`;

export function Furniture({ with: start, onBack, open }: ToolProps) {
  const began = useMemo(() => startOf(start), [start]);
  const [kind, setKind] = useLocal<Kind>('mueble', began?.kind ?? 'bench');
  const [sizes, setSizes] = useLocal<Record<Kind, Measures>>('mueble-medidas', FIRST);
  useEffect(() => { if (began) { setKind(began.kind); setSizes((before) => ({ ...before, [began.kind]: { ...before[began.kind], ...began.size } })); } }, [began, setKind, setSizes]);
  const own = sizes[kind];
  const change = (part: Partial<Measures>) => { setPicked(null); setSizes((before) => ({ ...before, [kind]: { ...before[kind], ...part } })); };

  const [apart, setApart] = useState(false);
  const [picked, setPicked] = useState<number | null>(null);
  const [kilos, setKilos] = useState<number | null>(null);
  /** The step they are at; past the last one, it is done. Null is the page with the measures. */
  const [at, setAt] = useState<number | null>(null);

  const measures = useMemo(() => (kind === 'shelf' ? own : { ...own, middle: needsMiddle(kind, own.long) }), [kind, own]);
  const pieces = useMemo(() => build(kind, measures), [kind, measures]);
  const cuts = useMemo(() => cutsOf(pieces), [pieces]);
  const shelf = kind === 'shelf' ? shelfWith(measures, kilos ?? START_KILOS) : null;
  const pull = pullText(pullOf(weightOf(pieces), measures.high));
  const letter = (role: Role) => cuts.find((cut) => cut.role === role)?.letter ?? '';
  const steps = kind === 'shelf' ? STEPS.onSides(letter, measures.middle, pull) : STEPS.onLegs(letter);
  const step = at === null ? null : steps[at] ?? null;
  const chosen = useMemo(() => (picked === null || !pieces[picked] ? null : pieces.flatMap((piece, i) => (piece.role === pieces[picked]!.role ? [i] : []))), [picked, pieces]);

  const swap = (next: Kind) => { setPicked(null); setKilos(null); setApart(false); setKind(next); };
  const home = at === null;
  const load = home && kilos !== null && shelf ? { kilos, sinks: shelf.sinks / (CM * 10), over: !shelf.fine } : null;
  const stage = <FurnitureStage pieces={pieces} step={step} apart={home && apart} load={load} chosen={home ? chosen : null} label={W.scene(kind, apart)} onPick={(i) => { if (home) { tap(); setPicked(i); } }} />;
  const [loud, setLoud] = useLocal('mueble-voz', false);
  useSaid(step, loud);
  useEffect(() => { if (at === steps.length) done(); }, [at, steps.length]);

  if (at !== null) {
    return (
      <Room title={step?.say ?? W.doneTitle} line={step ? step.more : W.doneLine(kind)} page={String(at)} stage={stage} stays onBack={() => setAt(at === 0 ? null : at - 1)}
        action={<VoiceKey voice={loud} onVoice={() => setLoud(!loud)} />}
        footer={step ? <Gold label={at === steps.length - 1 ? W.finish : W.next} icon="next" onPress={() => setAt(at + 1)} /> : <Gold label={W.sell} icon="tag" onPress={() => driver.show({ kind: 'sell', fields: { title: NAMES[kind], category: 'home', condition: 'new' } })} />}>
        <Awake />
        {step ? <Text style={words.label}>{W.stepOf(at + 1, steps.length)}</Text> : <Quiet label={W.again} onPress={() => setAt(0)} />}
        {step ? <Marks at={at} all={steps.length} /> : null}
        {step && typeof step.shows === 'number' ? <Used pieces={pieces} cuts={cuts} step={step.shows} /> : null}
        {step?.shows === 'apart' ? <CutList cuts={cuts} /> : null}
      </Room>
    );
  }
  const limits = SIZES[kind];
  return (
    <Room title={W.title} line={W.line} onBack={onBack} stage={stage} stays footer={<Gold label={W.make} icon="wrench" onPress={() => { setPicked(null); setAt(0); }} />}>
      <Choice options={KINDS.map((value) => ({ value, label: NAMES[value] }))} value={kind} onChange={swap} />
      {chosen ? <Told piece={pieces[picked!]!} cuts={cuts} many={chosen.length} /> : <Text style={words.label}>{W.touch}</Text>}
      <Quiet label={apart ? W.whole : W.apart} icon={apart ? 'square' : 'cards'} onPress={() => { setPicked(null); setApart(!apart); }} />
      <Dial label={W.long} min={limits.long[0]} max={limits.long[1]} step={STEP_CM} value={own.long} onChange={(long) => change({ long })} show={W.cm} />
      <Dial label={W.high} min={limits.high[0]} max={limits.high[1]} step={STEP_CM} value={own.high} onChange={(high) => change({ high })} show={W.cm} />
      {kind === 'table' ? <Dial label={W.boards} min={2} max={4} value={own.boards} onChange={(boards) => change({ boards })} show={(boards) => W.deep(boards, Math.round(deepOf(kind, boards) * CM))} /> : null}
      {kind === 'shelf' ? <Dial label={W.levels} min={3} max={6} value={own.levels} onChange={(levels) => change({ levels })} /> : null}
      <Heading>{W.strong}</Heading>
      {shelf ? <Weighed shelf={shelf} kilos={kilos} middle={own.middle} pull={pull} onKilos={setKilos} onMiddle={(middle) => change({ middle })} /> : <Note>{[kind === 'bench' ? W.seats(seatsOf(own.long)) : W.tableHolds, measures.middle ? W.legs : ''].filter(Boolean).join(' ')}</Note>}
      <Buying kind={kind} measures={measures} pieces={pieces} cuts={cuts} />
      <Quiet label={W.find} icon="search" onPress={() => open('board', 'hogar')} />
      <Text style={words.label}>{W.fair}</Text>
    </Room>
  );
}

/** Says each step when it arrives, for whoever has a saw in their hands. */
function useSaid(step: Step | null, loud: boolean) {
  const { say, hush } = useVoice();
  const text = step ? `${step.say}. ${step.more ?? ''}` : '';
  useEffect(() => { if (loud && text) say(text); else hush(); }, [hush, loud, say, text]);
}

type StageProps = { pieces: readonly Piece[]; step: Step | null; apart: boolean; load: { kilos: number; sinks: number; over: boolean } | null; chosen: readonly number[] | null; label: string; onPick: (i: number | null) => void };
function FurnitureStage({ pieces, step, apart, load, chosen, label, onPick }: StageProps) {
  const still = useStill();
  const { width, height } = useWindowDimensions();
  const { scene, make, stir } = useScene(createFurnitureScene, (furniture) => {
    furniture.build(pieces);
    furniture.step(typeof step?.shows === 'number' ? step.shows : null);
    furniture.apart(apart || step?.shows === 'apart');
    furniture.load(load);
    furniture.choose(chosen);
  }, [pieces, step?.shows, apart, load?.kilos, load?.sinks, load?.over, chosen]);
  return (
    <View style={styles.stage}>
      <Turntable height={Math.round(Math.min(STAGE.most, width * STAGE.wide, height * STAGE.of))} make={make} scene={scene} active still={still} stir={stir} label={label} onTap={(x, y) => onPick(scene.current?.pick(x, y) ?? null)} />
      <View pointerEvents="none" style={styles.edge} />
    </View>
  );
}

function Told({ piece, cuts, many }: { piece: Piece; cuts: readonly Cut[]; many: number }) {
  return (
    <Rise key={piece.role}>
      <Slab>
        <Text style={words.title}>{`${letterOf(cuts, piece)} · ${ROLES[piece.role]}`}</Text>
        <Text style={[words.body, styles.does]}>{DOES[piece.role]}</Text>
        <Text style={words.label}>{`${many} de ${Math.round(piece.long * CM)} cm, de ${wood(piece.stock.key, 1)}`}</Text>
      </Slab>
    </Rise>
  );
}

type WeighedProps = { shelf: Shelf; kilos: number | null; middle: boolean; pull: string; onKilos: (kilos: number) => void; onMiddle: (middle: boolean) => void };
function Weighed({ shelf, kilos, middle, pull, onKilos, onMiddle }: WeighedProps) {
  const given = kilos ?? START_KILOS;
  return (
    <>
      <Dial label={W.weight} min={5} max={80} step={5} value={given} onChange={onKilos} show={W.kilos} />
      {shelf.fine ? <Note>{`${W.holds(shelf.holds)}. ${W.like(given)}: ${W.sinks(shelf.sinks).toLowerCase()}`}</Note> : <Note tone="warn">{middle ? W.tooMuchStill(shelf.holds) : W.tooMuch(shelf.holds)}</Note>}
      {kilos !== null ? <Text style={words.label}>{W.drawn(DEEPER)}</Text> : null}
      <Switch label={W.middle} hint={W.middleHint} value={middle} onChange={onMiddle} />
      <Note tone="warn">{W.tips(pull)}</Note>
    </>
  );
}

function Buying({ kind, measures, pieces, cuts }: { kind: Kind; measures: Measures; pieces: readonly Piece[]; cuts: readonly Cut[] }) {
  const [town] = useTown();
  const [price, setPrice] = useLocal('mueble-pulgada', '');
  const planks = useMemo(() => planksFor(cuts), [cuts]);
  const bought = shopping(planks);
  const inches = inchesOf(planks);
  const screws = [1.5, 2, 3].map((size) => ({ size, many: pieces.filter((piece) => piece.screws.inches === size).reduce((sum, piece) => sum + piece.screws.many, 0) })).filter(({ many }) => many > 0);
  const cost = amountOf(price) * inches;
  const rows = [...bought.map(({ stock, varas, many }) => W.row(many, stock.key, varas)), ...screws.map(({ size, many }) => `${many} ${W.screws(size).toLowerCase()}`)];
  const send = () => void whatsapp(W.list(kind, `${W.cm(measures.long)} de largo por ${W.cm(measures.high)} de alto`, rows, cuts.map(({ letter, role, many, long }) => { const { name, value } = W.cut(letter, role, many, Math.round(long * CM)); return `${name}: ${value}`; })));
  return (
    <>
      <Slab>
        <Text style={words.heading}>{W.buy}</Text>
        {bought.map(({ stock, varas, many }) => <Bought key={`${stock.key}${varas}`} many={many} name={`${wood(stock.key, many)}, de ${varas} varas`} />)}
        {screws.map(({ size, many }) => <Bought key={size} many={many} name={W.screws(size).toLowerCase()} />)}
        {kind === 'shelf' ? <Bought many={2} name={W.anchors.toLowerCase()} /> : null}
        <Text style={[words.label, styles.sum]}>{W.inches(inches, feetOf(inches))}</Text>
        {cost > 0 ? <Fact name={W.cost} value={money(cost, town?.currency ?? 'USD')} /> : null}
      </Slab>
      <Field label={W.price} hint={W.priceHint} value={price} keyboardType="decimal-pad" maxLength={8} onChangeText={setPrice} />
      <Quiet label={W.send} icon="share" onPress={send} />
      <Opens label={W.cuts} icon="cards">
        <Heading>{W.cuts}</Heading>
        <Text style={words.label}>{W.cutsLine}</Text>
        <Cuts planks={planks} />
        <CutList cuts={cuts} />
      </Opens>
    </>
  );
}
function Bought({ many, name }: { many: number; name: string }) {
  return <View style={styles.bought}><Text style={styles.many}>{many}</Text><Text style={[words.body, kit.grow]}>{name}</Text></View>;
}

function CutList({ cuts }: { cuts: readonly Cut[] }) {
  return <View>{cuts.map(({ letter, role, many, long }) => <Fact key={letter} {...W.cut(letter, role, many, Math.round(long * CM))} />)}</View>;
}
/** Which pieces go in this step, so that they can be fetched. */
function Used({ pieces, cuts, step }: { pieces: readonly Piece[]; cuts: readonly Cut[]; step: number }) {
  const letters = new Set(pieces.filter((piece) => piece.step === step).map((piece) => letterOf(cuts, piece)));
  return <CutList cuts={cuts.filter(({ letter }) => letters.has(letter))} />;
}
function Marks({ at, all }: { at: number; all: number }) {
  return <View style={styles.marks}>{Array.from({ length: all }, (_, i) => <View key={i} style={[styles.mark, { backgroundColor: i <= at ? ink.gold : ink.line }]} />)}</View>;
}

const styles = StyleSheet.create({
  // What scrolls under it must not be seen through it.
  stage: { marginHorizontal: -18, backgroundColor: '#04060A' },
  edge: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 44, backgroundImage: 'linear-gradient(0deg, #04060A 0%, rgba(4,6,10,0) 100%)' },
  does: { marginVertical: 6 },
  bought: { flexDirection: 'row', alignItems: 'baseline', gap: 14, paddingVertical: 5 },
  many: { minWidth: 34, textAlign: 'right', fontSize: 24, lineHeight: 30, fontWeight: '300', color: ink.gold, fontVariant: ['tabular-nums'] },
  sum: { marginTop: 8 },
  marks: { flexDirection: 'row', gap: 5 },
  mark: { flex: 1, height: 3, borderRadius: 2 },
});
