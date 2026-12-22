import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { AppState, Pressable, StyleSheet, Text, View } from 'react-native';
import { mayAlert } from '../alerts/local';
import { AGO, dateOf, daysFrom, keyOf } from '../animals/petFacts';
import { createMotoScene, type Mood } from '../engine/motoScene';
import { PARTS, type Part } from '../engine/motoShape';
import { done, tap, useStill } from '../hub/feel';
import { Icon } from '../hub/icons';
import { Choice, Dial, Gold, Heading, Note, Opens, Quiet, Rise, Room, Slab, Sure, Switch, styles as kit } from '../hub/kit';
import { ink, words } from '../hub/material';
import { whatsapp } from '../hub/outside';
import { useTown } from '../hub/PlaceField';
import type { ToolProps } from '../hub/registry';
import { useScene } from '../hub/useScene';
import { H } from '../words/hubs';
import { MOTO as W } from '../words/moto';
import { forgetBike, nameOf, PAINTS, setReminders, useBike, type Bike } from './bikes';
import { exact, Fuel } from './Fuel';
import { burntOf, doneAgo, doneUnknown, kmOn, moodsOf, planOf, unitOf, WALK, type Act, type Done, type Timed } from './motoFacts';
import { MotoForm, newBike } from './MotoForm';
import { MotoPart } from './MotoPart';
import { MotoRows, whenWords } from './MotoRows';
import { MotoStage } from './MotoStage';
import { Odometer } from './Odometer';
import { partsOf, stopOf, WALK_START, WalkFooter, WalkPage, type Walked } from './Walk';

/**
 * "Tu moto al día": the motorcycle comes riding, stops, and what it needs lights up on it. Touched, each part comes close and
 * says when it is due and how it is done. Before riding, a look all round it. And what each kilometre costs in petrol.
 * Nothing leaves the phone.
 */
export function Moto({ onBack, with: start }: ToolProps) {
  const { garage, setGarage, bike, save } = useBike();
  const [today, setToday] = useState(() => keyOf(new Date()));
  useEffect(() => { const watch = AppState.addEventListener('change', (state) => { if (state === 'active') setToday(keyOf(new Date())); }); return () => watch.remove(); }, []);
  const [page, setPage] = useState<'bike' | 'new' | 'edit' | 'fuel'>(bike ? 'bike' : 'new');
  const keep = (next: Bike) => { save(next); void setReminders(next, today); };

  if (page === 'fuel' && bike) return <Fuel bike={bike} today={today} onChange={(part) => keep({ ...bike, ...part })} onBack={() => setPage('bike')} />;
  if (page !== 'bike' || !bike) {
    const isNew = page === 'new' || !bike;
    return <MotoForm key={page} start={isNew ? newBike(today) : bike} isNew={isNew} today={today} onSave={(next) => { keep(next); setPage('bike'); }} onBack={() => (bike ? setPage('bike') : onBack())} />;
  }
  return <Garaged key={bike.id} bike={bike} others={garage.bikes} today={today} first={PARTS.find((part) => part === start) ?? null} onSave={keep} onBack={onBack} onPage={setPage}
    onShow={(id) => setGarage((before) => ({ ...before, shown: id }))} onRemove={() => {
      void forgetBike(bike);
      const left = garage.bikes.filter(({ id }) => id !== bike.id);
      setGarage({ bikes: left, shown: null });
      if (left.length === 0) setPage('new');
    }} />;
}

type Props = {
  bike: Bike; others: readonly Bike[]; today: string; /** The part it was opened at. */ first: Part | null;
  onSave: (bike: Bike) => void; onShow: (id: string) => void; onRemove: () => void; onPage: (page: 'new' | 'edit' | 'fuel') => void; onBack: () => void;
};
const RIDE_S = 5;
const MOST_TOLD = 3;

function Garaged({ bike, others, today, first, onSave, onShow, onRemove, onPage, onBack }: Props) {
  const still = useStill();
  const [part, setPart] = useState<Part | null>(first);
  const [walk, setWalk] = useState<Walked | null>(null);
  const [setting, setSetting] = useState<number | null>(null);
  const [last, setLast] = useState<{ one: Done; wrong: boolean; never: boolean } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const plan = useMemo(() => planOf(bike, today), [bike, today]);
  const now = dateOf(today);
  const km = kmOn(bike, today);
  // The counter begins at the kilometres that were read the last time, and rolls to the ones there must be now.
  const [shownKm, setShownKm] = useState(bike.reading.km);
  useEffect(() => setShownKm(km), [km]);

  const stop = walk ? stopOf(walk) : null;
  // The helmet is on nobody yet: for it one steps back, and sees all of the motorcycle.
  const near = walk && stop !== 'helmet' ? stop : part;
  const ready = walk !== null && stop === null && walk.wrong.length === 0;
  const { scene, make, stir } = useScene(createMotoScene, (moto) => {
    moto.paint(PAINTS[bike.paint].light);
    moto.tell(walk ? Object.fromEntries(partsOf(walk.wrong).map((one) => [one, 'late' as const])) : moodsOf(plan));
    moto.choose(near);
    moto.light(ready || stop === 'lights');
  }, [bike.paint, plan, near, walk, ready]);
  // The first thing it does is arrive, unless somebody came to see one part of it.
  const makeArriving = useMemo(() => (...given: Parameters<typeof make>) => { const moto = make(...given); if (!still && !first) moto.arrive(); return moto; }, [first, make, still]);
  useEffect(() => { if (ready && !still) scene.current?.ride(RIDE_S); }, [ready, scene, still]);

  const change = (some: Partial<Bike>) => onSave({ ...bike, ...some });
  const choose = (next: Part | null) => { setLast(null); setWalk(null); setPart(next); };
  const did = (what: Part, act: Act, days: number) => {
    done();
    const one = doneAgo(bike, what, act, days, today);
    setLast({ one, wrong: bike.wrong.includes(what), never: false });
    change({ done: [...bike.done, one], wrong: bike.wrong.filter((other) => other !== what) });
  };
  const never = (what: Timed, act: Act) => { tap(); const one = doneUnknown(bike, what, act, today); setLast({ one, wrong: false, never: true }); change({ done: [...bike.done, one] }); };
  const take = (one: Done) => bike.done.filter((other) => other !== one && !(other.part === one.part && other.act === one.act && other.on === one.on && other.km === one.km));
  const undo = () => { if (!last) return; tap(); setLast(null); change({ done: take(last.one), wrong: last.wrong ? [...bike.wrong, last.one.part] : bike.wrong }); };
  const redate = (days: number) => { if (!last) return; const one = doneAgo(bike, last.one.part, last.one.act, days, today); setLast({ ...last, one }); change({ done: [...take(last.one), one] }); };
  const own = (what: Timed, act: Act, value: number | null) => {
    const { [act]: _, ...rest } = bike.own[what] ?? {};
    const mine = value === null ? rest : { ...rest, [act]: value };
    const { [what]: __, ...parts } = bike.own;
    change({ own: Object.keys(mine).length ? { ...parts, [what]: mine } : parts });
  };
  const has = (what: Timed, it: boolean) => change({ without: it ? bike.without.filter((other) => other !== what) : [...bike.without, what] });
  const tell = async (on: boolean) => {
    setProblem(null);
    if (on && !(await mayAlert(true))) return setProblem(H.noAlerts);
    return change({ tell: on });
  };
  const saveKm = () => { if (setting === null) return; done(); setSetting(null); setShownKm(setting); change({ reading: { km: setting, on: today } }); if (!still) scene.current?.ride(1); };
  const answer = (good: boolean) => {
    if (!walk || !stop) return;
    if (good) tap();
    const next = { at: walk.at + 1, wrong: good ? walk.wrong : [...walk.wrong, stop] };
    setWalk(next);
    // At the end it is written down: the day, and what has to be put right.
    if (next.at === WALK.length) { done(); change({ walked: today, wrong: [...new Set([...bike.wrong.filter((one) => !WALK.includes(one as typeof WALK[number])), ...partsOf(next.wrong)])] }); }
  };

  const model = W.models[bike.model];
  const read = daysFrom(bike.reading.on, today);
  const said = bike.counts && read === 0 ? W.km(km) : W.roughly(W.km(km));
  const due = part ? plan.find((one) => one.part === part) ?? null : null;
  const doing = due ? W.did[due.part][due.act] : undefined;
  const lines = plan.filter(({ mood }) => mood === 'late' || mood === 'now' || mood === 'unknown').map((one) => `${W.names[one.part]}: ${whenWords(one, today, bike.wrong.includes(one.part)).toLowerCase()}`);
  const had = [...bike.done].filter((one) => one.on <= today).sort((a, b) => b.on.localeCompare(a.on) || b.km - a.km);
  const mechanic = () => void whatsapp(W.mechanicWords(bike.name ? `${bike.name}, ${model}` : model, said, lines, had.slice(0, MOST_TOLD).map((one) => `${W.names[one.part]}, ${W.hadLine(dateOf(one.on), now, one.km)}`)));

  const count = (...moods: Mood[]) => plan.filter(({ mood }) => moods.includes(mood)).length;
  const page = walk ? 'walk' : part ?? 'bike';
  /** What each kind of page is called, and the one thing to do on it. */
  const head = (): { title: string; line?: string; footer?: ReactNode } => {
    if (walk) return { title: W.walkTitle, line: walk.at === 0 ? W.walkLine : undefined, footer: <WalkFooter walked={walk} onAnswer={answer} onEnd={() => choose(null)} /> };
    if (part) return { title: W.names[part], line: W.also[part], footer: doing && due && !last ? <Gold label={doing} icon="check" onPress={() => did(due.part, due.act, 0)} /> : undefined };
    return {
      title: nameOf(bike), line: W.line(bike.name ? model : W.title, said),
      footer: setting === null ? <Gold label={W.walk} icon="shield" onPress={() => setWalk(WALK_START)} /> : <Gold label={W.saveKm} icon="check" onPress={saveKm} />,
    };
  };
  const counter = bike.counts ? W.odometer : W.sinceHere;
  return (
    <Room {...head()} page={page} onBack={() => (page === 'bike' ? onBack() : choose(null))}
      stage={(
        <View style={styles.stage}>
          <MotoStage make={makeArriving} scene={scene} active still={still} stir={stir} label={W.scene(nameOf(bike))} onTap={(x, y) => { if (walk) return; const hit = scene.current?.pick(x, y) ?? null; if (hit) tap(); choose(hit); }} />
          {page === 'bike' ? <Text style={[words.label, styles.middle]}>{W.hint}</Text> : null}
        </View>
      )}>
      {last && part ? <Noted last={last} onUndo={undo} onRedate={redate} today={today} /> : null}
      {walk ? <WalkPage walked={walk} model={bike.model} onSee={(one) => choose(one)} /> : null}
      {part && !walk ? <MotoPart key={part} bike={bike} part={part} due={due} today={today} onDid={(act, days) => did(part, act, days)} onNever={(act) => never(part as Timed, act)} onOwn={own} onHas={(it) => has(part as Timed, it)} /> : null}
      {page === 'bike' ? (
        <>
          {others.length > 1 ? <Choice label={W.whose} options={others.map((one) => ({ value: one.id, label: nameOf(one) }))} value={bike.id} onChange={onShow} /> : null}
          <View style={styles.counter}>
            <Text style={[words.label, styles.middle]}>{setting === null ? counter : W.turn}</Text>
            <Odometer km={setting ?? shownKm} label={W.odometer} onSet={setting === null ? undefined : setSetting} />
            {setting === null && read > 0 && km > bike.reading.km ? <Text style={[words.label, styles.middle]}>{W.counted(km - bike.reading.km, dateOf(bike.reading.on), now)}</Text> : null}
            {setting !== null ? <Quiet label={W.cancel} onPress={() => setSetting(null)} /> : null}
            {setting === null && bike.counts ? <Quiet label={W.setKm} icon="pen" onPress={() => setSetting(km)} /> : null}
          </View>
          <View><Heading>{W.next}</Heading><Text style={words.soft}>{W.summary(count('late', 'now'), count('unknown'))}</Text></View>
          <MotoRows bike={bike} plan={plan} today={today} onChoose={choose} />
          <Switch label={W.tell} hint={W.tellHint} value={bike.tell} onChange={(on) => void tell(on)} />
          {problem ? <Note tone="warn">{problem}</Note> : null}
          <Petrol bike={bike} onPress={() => onPage('fuel')} />
          <Quiet label={W.mechanic} icon="share" onPress={mechanic} />
          {had.length ? (
            <Opens label={W.had(had.length)} icon="book">
              <Heading>{W.hadTitle}</Heading>
              {had.map((one, i) => <Had key={`${one.part}${one.on}${one.km}${i}`} what={W.jobs[one.part][one.act] ? `${W.names[one.part]}: ${W.jobs[one.part][one.act]!.toLowerCase()}` : W.names[one.part]} when={W.hadLine(dateOf(one.on), now, one.km)} label={W.forget(one.part, dateOf(one.on), now)} onRemove={() => { tap(); change({ done: take(one) }); }} />)}
            </Opens>
          ) : null}
          <Text style={words.label}>{W.fair(bike.model)}</Text>
          <Quiet label={W.edit} icon="wrench" onPress={() => onPage('edit')} />
          <Quiet label={W.another} icon="plus" onPress={() => onPage('new')} />
          <Sure label={W.remove} ask={W.removeAsk} yes={H.yes} no={H.no} tone="warn" onYes={onRemove} />
        </>
      ) : null}
    </Room>
  );
}

/** What was just written down, and the two ways it can be wrong: it was not done, or not today. */
function Noted({ last: { one, never }, today, onUndo, onRedate }: { last: { one: Done; never: boolean }; today: string; onUndo: () => void; onRedate: (days: number) => void }) {
  const [when, setWhen] = useState<number | null>(null);
  const days = Math.max(0, daysFrom(one.on, today));
  return (
    <Rise>
      <Note>
        <Text style={words.body}>{never ? W.notedNever : W.noted(one.part, days)}</Text>
        {when === null ? null : <Dial label={W.days} min={0} max={AGO.length} value={when} onChange={(stop) => { setWhen(stop); onRedate(daysOf(stop)); }} show={(stop) => W.daysAgo(daysOf(stop))} />}
        <View style={kit.pair}>
          {never || when !== null ? null : <View style={kit.grow}><Quiet label={W.notToday} onPress={() => setWhen(0)} /></View>}
          <View style={kit.grow}><Quiet label={W.undo} onPress={onUndo} /></View>
        </View>
      </Note>
    </Rise>
  );
}
const WEEK = 7;
const MONTH = 30.4;
/** The stops of that ruler: today, some weeks, some months. */
const daysOf = (stop: number): number => { const ago = AGO[stop - 1]; return ago ? Math.round(ago.n * (ago.unit === 'week' ? WEEK : MONTH)) : 0; };

function Petrol({ bike, onPress }: { bike: Bike; onPress: () => void }) {
  const [town] = useTown();
  const burnt = useMemo(() => burntOf(bike.fills, unitOf(town?.code.split('.')[1] ?? null)), [bike.fills, town]);
  return (
    <Slab label={W.fuel} onPress={onPress}>
      <View style={styles.row}>
        <Icon name="drop" size={30} />
        <View style={kit.grow}><Text style={words.heading}>{W.fuel}</Text><Text style={words.soft}>{burnt ? `${W.perKm} ${exact(burnt.perKm, town?.currency ?? 'USD')}` : W.fuelStart}</Text></View>
        <Icon name="next" size={20} tint={ink.soft} />
      </View>
    </Slab>
  );
}

function Had({ what, when, label, onRemove }: { what: string; when: string; label: string; onRemove: () => void }) {
  return (
    <View style={styles.row}>
      <View style={kit.grow}><Text style={words.body}>{what}</Text><Text style={[words.label, kit.tabular]}>{when}</Text></View>
      <Pressable accessibilityRole="button" accessibilityLabel={label} hitSlop={12} onPress={onRemove}><Icon name="close" size={18} tint={ink.soft} /></Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  stage: { gap: 8 },
  middle: { textAlign: 'center' },
  counter: { gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
});
