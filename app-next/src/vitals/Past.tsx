import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { tap } from '../hub/feel';
import { Choice, Fact, Gold, Heading, Note, Quiet, Room, Slab, Sure, styles as kit } from '../hub/kit';
import { ink, words } from '../hub/material';
import { useLocal } from '../local/store';
import { dayWords, hourWords } from '../salud/companyFacts';
import { H } from '../words/hubs';
import { KIND_WORDS, VITALS as W } from '../words/vitals';
import { Chart } from './Chart';
import { groups, inPeriod, PERIODS, pictureOf, summaryOf, type Item, type Period } from './chartFacts';
import { noteOf, toldOf } from './dialWords';
import { TONES } from './Gauge';
import { KINDS, readingsOf, written, type Book, type Kind, type Person, type Reading } from './vitalsFacts';

/** How it goes: the picture first, then what sums it up, and every reading under it. */
type Props = { book: Book; setBook: (change: (before: Book) => Book) => void; person: Person; onPaper: () => void; onBack: () => void };
const HEIGHT = 212;
const FIRST = 20;
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export function Past({ book, setBook, person, onPaper, onBack }: Props) {
  const [last, setLast] = useLocal<Kind>('medidas-cual', 'pressure');
  const kinds = KINDS.filter((kind) => readingsOf(book, person.id, kind).length > 0);
  const kind = kinds.includes(last) ? last : (kinds[0] ?? last);
  const [period, setPeriod] = useState<Period>('week');
  const [chosen, setChosen] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  const readings = readingsOf(book, person.id, kind);
  const [now] = useState(() => Date.now());
  const picture = useMemo(() => pictureOf(readings, kind, person, period, now), [kind, now, period, person, readings]);
  const shown = inPeriod(readings, period, now);
  const item = picture.items.find(({ key }) => key === chosen) ?? picture.items.at(-1) ?? null;
  const change = (next: () => void) => { setChosen(null); setAll(false); next(); };
  const list = all ? shown : shown.slice(0, FIRST);
  return (
    <Room title={W.history} line={person.name || W.me} onBack={onBack} footer={<Gold label={W.paper} icon="page" onPress={onPaper} />}>
      {kinds.length > 1 ? <Choice options={kinds.map((value) => ({ value, label: KIND_WORDS[value].name }))} value={kind} onChange={(next) => change(() => setLast(next))} /> : null}
      <Choice options={PERIODS.map((value) => ({ value, label: W.periods[value] }))} value={period} onChange={(next) => change(() => setPeriod(next))} />
      <Slab>
        {item ? <Readout item={item} kind={kind} period={period} /> : <Text style={words.soft}>{W.nonePeriod}</Text>}
        <Chart picture={picture} kind={kind} height={HEIGHT} chosen={item?.key ?? null} onChoose={({ key }) => setChosen(key)} />
        <Text style={words.label}>{[...picture.limits.map(({ text }) => text), kind === 'sugar' && shown.some(({ when }) => when === 'after') ? W.hollow : ''].filter(Boolean).join('. ')}</Text>
      </Slab>
      <View>{summaryOf(shown, kind).map(({ name, value, count }) => <Fact key={name} name={`${name} · ${W.measured(count)}`} value={value} />)}</View>
      {byDay(list).map(([day, some]) => (
        <View key={day} style={styles.day}>
          <Heading>{capital(day)}</Heading>
          {some.map((reading) => <Line key={reading.id} reading={reading} person={person} all={readings} onRemove={() => setBook((before) => ({ ...before, readings: before.readings.filter(({ id }) => id !== reading.id) }))} />)}
        </View>
      ))}
      {shown.length > list.length ? <Quiet label={W.more} onPress={() => setAll(true)} /> : null}
      <Note>{W.notDiagnosis}</Note>
    </Room>
  );
}

const byDay = (readings: readonly Reading[]) => groups(readings, ({ at }) => dayWords(new Date(at)));

/** The one under the finger, in words. */
function Readout({ item: { at, half, measure, count }, kind, period }: { item: Item; kind: Kind; period: Period }) {
  const date = new Date(at);
  const hour = period === 'week' && kind === 'pressure' && half ? W.averages[half].toLowerCase() : hourWords(date);
  const when = kind === 'pressure' && period !== 'week' ? '' : hour;
  return (
    <View accessible style={styles.readout}>
      <Text style={styles.number}>{written(measure)}<Text style={words.label}>{`  ${KIND_WORDS[kind].unit}`}</Text></Text>
      <Text style={words.soft}>{[kind === 'pressure' && period === 'all' ? W.weekOf(dayWords(date)) : capital(dayWords(date)), when, count > 1 ? W.average(count) : ''].filter(Boolean).join(' · ')}</Text>
    </View>
  );
}

function Line({ reading, person, all, onRemove }: { reading: Reading; person: Person; all: readonly Reading[]; onRemove: () => void }) {
  const [open, setOpen] = useState(false);
  const { title, tone } = toldOf(reading, person, all);
  const note = noteOf(reading);
  return (
    <View style={styles.block}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={[hourWords(new Date(reading.at)), written(reading), title, note].filter(Boolean).join('. ')} onPressIn={tap} onPress={() => setOpen(!open)} style={({ pressed }) => [styles.line, pressed && kit.quietDown]}>
        <Text style={[words.soft, styles.hour]}>{hourWords(new Date(reading.at))}</Text>
        <Text style={[words.body, kit.tabular, styles.value]}>{written(reading)}</Text>
        <Text style={[words.body, styles.title, { color: TONES[tone] }]}>{title}</Text>
      </Pressable>
      {note ? <Text style={words.label}>{capital(note)}</Text> : null}
      {open ? <Sure label={W.remove} ask={W.removeAsk} yes={H.yes} no={H.no} tone="warn" onYes={onRemove} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  day: { gap: 2 },
  readout: { minHeight: 62 },
  number: { fontSize: 33, lineHeight: 40, fontWeight: '300', color: ink.title },
  block: { paddingVertical: 4, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: ink.line },
  line: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 12 },
  hour: { width: 98 },
  value: { width: 78, fontWeight: '600', color: ink.title },
  title: { flex: 1, textAlign: 'right' },
});
