import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { Part } from '../engine/motoShape';
import { Choice, Dial, Fact, Heading, Note, Opens, Quiet, Rise, styles as kit } from '../hub/kit';
import { recess, words } from '../hub/material';
import { MOTO as W } from '../words/moto';
import type { Bike } from './bikes';
import { everyOf, MAKERS, SPECS, type Act, type Due, type Timed } from './motoFacts';
import { tintOf, Wait, whenWords, whyWords } from './MotoRows';

/** One part of it, with the camera close: when it is due, what its maker says, and how it is done. */
type Ago = keyof typeof W.ago;
const DAYS: Record<Exclude<Ago, 'never'>, number> = { today: 0, week: 7, month: 30, quarter: 91, half: 182 };
const OWN = { min: 100, step: 100, most: 3 };
const ACTS = ['look', 'renew'] as const;

type Props = {
  bike: Bike;
  part: Part;
  /** Lights are never due; and one can be without fluid for its brakes. */
  due: Due | null;
  today: string;
  onDid: (act: Act, days: number) => void;
  onNever: (act: Act) => void;
  onOwn: (part: Timed, act: Act, km: number | null) => void;
  onHas: (has: boolean) => void;
};

export function MotoPart({ bike, part, due, today, onDid, onNever, onOwn, onHas }: Props) {
  const wrong = bike.wrong.includes(part);
  const timed = part === 'lights' ? null : part;
  const without = timed !== null && bike.without.includes(timed);
  const other = due && timed ? ACTS.find((act) => act !== due.act && MAKERS[bike.model][timed][act]) : undefined;
  const job = due ? W.jobs[part][due.act] : undefined;
  const sooner = W.sooner[part];
  const careful = W.careful[part];
  return (
    <>
      {due ? (
        <Rise style={styles.top}>
          <Text style={[words.heading, { color: tintOf(due.mood) }]}>{whenWords(due, today, wrong)}</Text>
          <Wait used={due.used} mood={due.mood} />
          {job ? <Text style={words.body}>{job}</Text> : null}
          {timed && !wrong ? <Text style={words.soft}>{[whyWords(bike, timed, due.act), sooner].filter(Boolean).join(' ')}</Text> : null}
        </Rise>
      ) : null}
      {without ? <Note><Text style={words.body}>{W.withoutLine}</Text><Quiet label={W.with} onPress={() => onHas(true)} /></Note> : null}
      {due?.mood === 'unknown' && !wrong ? (
        <Choice label={W.last} options={(Object.keys(W.ago) as Ago[]).map((value) => ({ value, label: W.ago[value] }))} value={null} onChange={(ago) => (ago === 'never' ? onNever(due.act) : onDid(due.act, DAYS[ago]))} />
      ) : null}
      {other ? <Quiet label={W.did[part][other]!} icon="check" onPress={() => onDid(other, 0)} /> : null}
      <Specs model={bike.model} part={part} />
      <Heading>{W.how}</Heading>
      {W.steps[part].map((step, i) => (
        <Rise key={step} order={i} style={styles.step}>
          <View style={[recess, styles.count]}><Text style={styles.number}>{i + 1}</Text></View>
          <Text style={[words.body, kit.grow]}>{step}</Text>
        </Rise>
      ))}
      {careful ? <Note tone="warn">{careful}</Note> : null}
      {part === 'fluid' && !without ? <Quiet label={W.without} onPress={() => onHas(false)} /> : null}
      {timed && !without ? <Opens label={W.change} icon="pen"><Own bike={bike} part={timed} onOwn={onOwn} /></Opens> : null}
    </>
  );
}

/** What its maker prints and nobody has at hand; the question at every petrol station first of all. */
export function Specs({ model, part }: { model: Bike['model']; part: Part }) {
  if (model === 'other') return part === 'tyres' || part === 'oil' ? <Note>{W.specNone}</Note> : null;
  const { oil, air, slack, plug, tread } = SPECS[model];
  const same = air.alone.join() === air.two.join();
  const facts: Partial<Record<Part, readonly (readonly [string, string])[]>> = {
    oil: [[W.names.oil, W.specOil(oil.litres, oil.grade, oil.norm)]],
    tyres: [[same ? W.specAir.both : W.specAir.alone, W.specAir.of(air.alone)], ...(same ? [] : [[W.specAir.two, W.specAir.of(air.two)] as const]), ...(tread ? [[W.specTread, W.tread(tread)] as const] : [])],
    chain: [[W.specSlack, W.slack(slack)]],
    plug: [[W.specPlug, plug.name], [W.specGap, W.gap(plug.gap)]],
  };
  const mine = facts[part];
  return mine ? <View><Heading>{part === 'tyres' ? W.specAir.unit : W.spec}</Heading>{mine.map(([name, value]) => <Fact key={name} name={name} value={value} />)}</View> : null;
}

function Own({ bike, part, onOwn }: { bike: Bike; part: Timed; onOwn: Props['onOwn'] }) {
  const [touched, setTouched] = useState(false);
  const own = Boolean(bike.own[part]);
  return (
    <>
      <Text style={words.soft}>{W.changeLine}</Text>
      {ACTS.map((act) => {
        const every = everyOf(bike, part, act);
        const makers = MAKERS[bike.model][part][act]?.km;
        return every?.km && makers ? <Dial key={act} label={W.jobs[part][act] ?? ''} min={OWN.min} max={makers * OWN.most} step={OWN.step} value={every.km} onChange={(km) => { setTouched(true); onOwn(part, act, km === makers ? null : km); }} show={W.km} /> : null;
      })}
      {own || touched ? <Quiet label={W.changeBack} onPress={() => { setTouched(false); ACTS.forEach((act) => onOwn(part, act, null)); }} /> : null}
    </>
  );
}

const styles = StyleSheet.create({
  top: { gap: 9 },
  step: { flexDirection: 'row', alignItems: 'flex-start', gap: 14 },
  count: { width: 34, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  number: { fontFamily: 'serif', fontSize: 17, color: '#F5E4C1' },
});
