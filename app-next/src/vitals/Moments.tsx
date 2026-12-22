import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Awake } from '../hub/Awake';
import { tap } from '../hub/feel';
import { Icon, type IconName } from '../hub/icons';
import { Choice, Gold, Note, Opens, Quiet, Rise, Slab, styles as kit } from '../hub/kit';
import { gold, ink, obsidian, words } from '../hub/material';
import { map, whatsapp } from '../hub/outside';
import { useLocal } from '../local/store';
import { dial } from '../salud/AidParts';
import { momentWords } from '../salud/companyFacts';
import { AID } from '../words/aid';
import { H } from '../words/hubs';
import { DENGUE, HAS_WORDS, HOW, KIND_WORDS, PLACE_WORDS, SIGNS, VITALS as W, WHEN_WORDS, WHO_WORDS, type MeaningKey, type SignsKey } from '../words/vitals';
import { Chart } from './Chart';
import { pictureOf } from './chartFacts';
import { saidOf, type toldOf, type Why } from './dialWords';
import type { Heard } from './heardFacts';
import type { useMeasuring } from './useMeasuring';
import { inWeek, KINDS, PLANS, readingsOf, SCALES, USUAL, weekDone, weekOf, WEEK_DAYS, type Beyond, type Book, type Has, type Kind, type Person, type Place, type Reading, type Week, type When, type Who } from './vitalsFacts';

/** What stands under the instrument in each moment. Large words, and only those that are needed now. */
type Measuring = ReturnType<typeof useMeasuring>;
type Page = 'past' | 'people' | 'paper' | 'week';
const ICONS: Record<Kind, IconName> = { pressure: 'beat', sugar: 'drop', heat: 'thermometer', oxygen: 'lungs' };
const options = <T extends string>(from: Readonly<Record<T, string>>) => (Object.entries(from) as Array<[T, string]>).map(([value, label]) => ({ value, label }));

export function Resting({ measuring, last, book, person, go }: { measuring: Measuring; last?: Reading; book: Book; person: Person; go: (page: Page) => void }) {
  const { heard: { kind }, moment, turnTo, hears } = measuring;
  if (moment.at !== 'rest') return null;
  if (moment.ask) return <Rise key={moment.ask}><Text accessibilityLiveRegion="polite" style={styles.say}>{moment.ask}</Text></Rise>;
  const problem = moment.problem === 'number' ? W.unheard : moment.problem && H.unheard[moment.problem as keyof typeof H.unheard];
  const { ask, example } = KIND_WORDS[kind];
  return (
    <>
      {problem ? <Note tone="warn">{problem}</Note> : <Text style={[words.label, styles.centre]}>{last ? W.last(momentWords(new Date(last.at).toISOString()).toLowerCase()) : W.none}</Text>}
      <Tabs value={kind} onChange={turnTo} />
      <Text style={words.soft}>{hears ? W.tap(ask, example) : W.line}</Text>
      {kind === 'pressure' ? <Quiet label={W.withMe} icon="clock" onPress={measuring.stepByStep} /> : null}
      <History readings={readingsOf(book, person.id, kind)} kind={kind} person={person} onOpen={() => go('past')} />
      {kind === 'pressure' && (person.who === 'adult' || person.who === 'pregnant') ? <WeekSlab book={book} person={person} onOpen={() => go('week')} /> : null}
      {kind === 'pressure' ? null : <Opens key={kind} label={W.how} icon="read"><Ways kind={kind} /></Opens>}
      {book.readings.some(({ person: whose }) => whose === person.id) ? <Quiet label={W.paper} icon="page" onPress={() => go('paper')} /> : null}
      <Text style={words.label}>{W.notDiagnosis}</Text>
    </>
  );
}

/** What the instrument measures, side by side: a picture and a word for each. */
function Tabs({ value, onChange }: { value: Kind; onChange: (kind: Kind) => void }) {
  return (
    <View accessibilityRole="radiogroup" style={styles.tabs}>
      {KINDS.map((kind) => {
        const on = kind === value;
        return (
          <Pressable key={kind} accessibilityRole="radio" accessibilityLabel={KIND_WORDS[kind].name} accessibilityState={{ selected: on }} onPressIn={tap} onPress={() => onChange(kind)} style={({ pressed }) => [on ? gold : obsidian, styles.tab, pressed && !on && kit.quietDown]}>
            <Icon name={ICONS[kind]} size={25} tint={on ? ink.onGold : ink.gold} weight={on ? 1.9 : 1.6} />
            <Text numberOfLines={1} maxFontSizeMultiplier={1.15} style={[words.label, styles.tabWord, { color: on ? ink.onGold : ink.text }]}>{KIND_WORDS[kind].name}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** How it has gone these days, small: the whole of it is a touch away. */
const SMALL = 74;
function History({ readings, kind, person, onOpen }: { readings: Reading[]; kind: Kind; person: Person; onOpen: () => void }) {
  if (readings.length < 2) return null;
  return (
    <Slab label={W.history} onPress={onOpen}>
      <View style={styles.row}><Text style={[words.heading, kit.grow]}>{W.history}</Text><Icon name="next" size={22} tint={ink.gold} /></View>
      <Chart picture={pictureOf(readings, kind, person, 'week', Date.now())} kind={kind} height={SMALL} bare />
    </Slab>
  );
}

function WeekSlab({ book, person, onOpen }: { book: Book; person: Person; onOpen: () => void }) {
  const [week] = useLocal<Week | null>('medidas-semana', null);
  const mine = week?.person === person.id ? week : null;
  const line = mine ? W.weekGoes(weekDone(weekOf(mine, inWeek(mine, book.readings), new Date())), WEEK_DAYS * 2) : W.weekLine;
  return (
    <Slab label={`${W.week}. ${line}`} onPress={onOpen} style={styles.week}>
      <Icon name="sun" size={28} tint={ink.gold} />
      <View style={kit.grow}><Text style={words.heading}>{W.week}</Text><Text style={words.soft}>{line}</Text></View>
      <Icon name="next" size={22} tint={ink.gold} />
    </Slab>
  );
}

const Ways = ({ kind }: { kind: Kind }) => <>{HOW[kind].map((way, i) => <View key={way} style={styles.way}><Text style={[words.heading, styles.count]}>{i + 1}</Text><Text style={[words.body, kit.grow]}>{way}</Text></View>)}</>;

export function Hearing({ kind, half }: { kind: Kind; half: boolean }) {
  const { ask, example } = KIND_WORDS[kind];
  return <Rise key={String(half)}><Text style={styles.say}>{half ? W.other : ask}</Text>{half ? null : <Text style={[words.soft, styles.example]}>{example}</Text>}</Rise>;
}

/** While they type there is nothing to say; but a sugar meter does not always give a number. */
const EDGE: Record<Beyond, number> = { HI: SCALES.sugar.most, LO: SCALES.sugar.least };
export function Typing({ kind, onBeyond }: { kind: Kind; onBeyond: (heard: Heard) => void }) {
  if (kind !== 'sugar') return null;
  return (
    <View style={styles.beyond}>
      <Text style={words.label}>{W.beyond}</Text>
      <View style={kit.pair}>{(Object.keys(EDGE) as Beyond[]).map((beyond) => <View key={beyond} style={kit.grow}><Quiet label={W.beyonds[beyond]} onPress={() => onBeyond({ kind, upper: EDGE[beyond], beyond })} /></View>)}</View>
      <Text style={words.label}>{W.beyondNote}</Text>
    </View>
  );
}

/** Whether it was heard well; and what changes its meaning, when they did not say it. */
type AskedProps = { heard: Heard; typed: boolean; /** The phone is waiting for a yes. */ answering: boolean; person: Person; onSet: (more: Partial<Heard>) => void; onPerson: (more: Partial<Person>) => void };
export function Asked({ heard, typed, answering, person, onSet, onPerson }: AskedProps) {
  return (
    <Rise style={styles.asked}>
      <View>
        <Text accessibilityLiveRegion="polite" style={styles.say}>{typed ? W.isItTyped : W.isIt}</Text>
        {answering && person.known ? <Text style={[words.soft, styles.example]}>{W.sayIt}</Text> : null}
      </View>
      {heard.kind === 'sugar' ? <Choice<When> label={W.when} options={options(WHEN_WORDS)} value={heard.when ?? 'other'} onChange={(when) => onSet({ when })} /> : null}
      {heard.kind === 'heat' ? <Choice<Place> label={W.where} options={options(PLACE_WORDS)} value={heard.place ?? USUAL} onChange={(place) => onSet({ place })} /> : null}
      {person.known ? null : (
        <>
          <Text style={words.heading}>{W.whose}</Text>
          <Choice<Who> options={options(WHO_WORDS)} value={person.who} onChange={(who) => onPerson({ who })} />
          <Choice<Has> many label={W.has} options={options(HAS_WORDS)} value={person.has} onChange={(has) => onPerson({ has })} />
        </>
      )}
    </Rise>
  );
}

/** With any of these nobody waits. Two side by side: all of them are seen at once. */
function Signs({ of, ambulance }: { of: SignsKey; ambulance: string }) {
  return (
    <Note tone="warn">
      <Text style={[words.body, styles.strong]}>{W.signs(ambulance)}</Text>
      <View style={styles.signs}>{SIGNS[of].map((sign) => <View key={sign} style={styles.sign}><View style={styles.dash} /><Text style={[words.body, kit.grow]}>{sign}</Text></View>)}</View>
    </Note>
  );
}

type Means = ReturnType<typeof toldOf>;
/** What it means and what to do, for whoever is alone with it. */
export function Told({ reading, means, name, ambulance, onWeek }: { reading: Reading; means: Means; name: string; ambulance: string; onWeek: () => void }) {
  const plan = PLANS[means.key];
  const worries = means.tone === 2 || means.tone === 3;
  return (
    <Rise style={styles.asked}>
      <Text accessibilityLiveRegion="polite" style={styles.say}>{means.line}</Text>
      {(reading.of ?? 1) > 1 ? <Text style={words.label}>{W.average(reading.of!)}</Text> : null}
      {means.more ? <Text style={words.soft}>{means.more}</Text> : null}
      {plan?.signs ? <Signs of={plan.signs} ambulance={ambulance} /> : null}
      {plan?.dengue ? <Note><Text style={[words.body, styles.strong]}>{DENGUE.title}</Text>{DENGUE.lines.map((line) => <Text key={line} style={words.soft}>{line}</Text>)}</Note> : null}
      {plan?.week ? <Quiet label={W.week} icon="sun" onPress={onWeek} /> : null}
      {worries ? <Quiet label={W.tell} icon="share" onPress={() => void whatsapp(W.message(name, saidOf(reading), means.title))} /> : null}
      <Text style={words.label}>{W.notDiagnosis}</Text>
    </Rise>
  );
}

/** The next thing to do, in gold; and the way out. */
export function ToldKeys({ meaning, ambulance, onBegin, onDone }: { meaning: MeaningKey; ambulance: string; onBegin: (why: Why) => void; onDone: () => void }) {
  const plan = PLANS[meaning];
  const leave = <Quiet label={W.done} onPress={onDone} />;
  const near = <Quiet label={W.hospitals} icon="route" onPress={() => void map(W.hospital)} />;
  // The number is always under the thumb while there is a sign to look for.
  const other = plan?.signs ? <Quiet label={W.call(ambulance)} icon="phone" tone="warn" onPress={() => void dial(ambulance)} /> : null;
  if (plan?.call) return <><Gold label={AID.call(ambulance)} icon="phone" onPress={() => void dial(ambulance)} /><Two left={leave} right={near} /></>;
  if (plan?.sweet) return <><Gold label={W.ate} icon="clock" onPress={() => onBegin('sweet')} /><Two left={leave} right={other} /></>;
  if (plan?.again) return <><Gold label={W.again(plan.again)} icon="clock" onPress={() => onBegin('again')} /><Two left={leave} right={other} /></>;
  if (plan?.today) return <><Gold label={W.centres} icon="route" onPress={() => void map(W.centre)} /><Two left={leave} right={other} /></>;
  return <><Gold label={W.done} icon="check" onPress={onDone} />{other}</>;
}
const Two = ({ left, right }: { left: ReactNode; right: ReactNode }) => (right ? <View style={kit.pair}><View style={kit.grow}>{left}</View><View style={kit.grow}>{right}</View></View> : left);

export function Waiting({ why, first, ambulance, onLeave }: { why: Why; /** It is the minute between the two of a reading. */ first: boolean; ambulance: string; onLeave: () => void }) {
  return (
    <>
      <Awake />
      <Text style={styles.say}>{first ? W.first : W.waiting[why]}</Text>
      {first ? <Text style={words.soft}>{W.firstMore}</Text> : null}
      {why === 'sweet' ? <Signs of="faint" ambulance={ambulance} /> : null}
      <Quiet label={W.stop} onPress={onLeave} />
    </>
  );
}

export function Step({ text, at, of }: { text: string; at: number; of: number }) {
  return <Rise key={text}><Awake /><Text style={[words.label, styles.of]}>{W.step(at + 1, of)}</Text><Text accessibilityLiveRegion="polite" style={styles.say}>{text}</Text></Rise>;
}

const styles = StyleSheet.create({
  say: { fontFamily: 'serif', fontSize: 25, lineHeight: 33, color: ink.title },
  asked: { gap: 16 },
  example: { marginTop: 8 },
  of: { marginBottom: 6, color: ink.gold },
  centre: { textAlign: 'center' },
  beyond: { gap: 10 },
  tabs: { flexDirection: 'row', gap: 8 },
  tab: { flex: 1, minHeight: 72, borderRadius: 18, alignItems: 'center', justifyContent: 'center', gap: 5, paddingVertical: 10 },
  tabWord: { fontWeight: '600' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  week: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  way: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  count: { width: 20, textAlign: 'center', color: ink.gold },
  strong: { fontWeight: '600', color: ink.title },
  signs: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 6 },
  sign: { width: '50%', flexDirection: 'row', gap: 9, alignItems: 'flex-start', paddingRight: 8 },
  dash: { width: 9, height: 2, borderRadius: 1, marginTop: 11, backgroundColor: ink.ember },
});
