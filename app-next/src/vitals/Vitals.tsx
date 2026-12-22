import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { tap } from '../hub/feel';
import { Icon } from '../hub/icons';
import { Key, Keys } from '../hub/Keys';
import { Gold, Quiet, Room, styles as kit } from '../hub/kit';
import { ink, obsidian, words } from '../hub/material';
import { useTown } from '../hub/PlaceField';
import type { ToolProps } from '../hub/registry';
import { useVoice } from '../hub/voice';
import { useLocal } from '../local/store';
import { VoiceKey } from '../salud/AidParts';
import { countryOf } from '../salud/emergencyNumbers';
import { HOW, KIND_WORDS, VITALS as W } from '../words/vitals';
import { clockOf, partly, saidOf, shownOf, shownWait, toldOf, type Shown } from './dialWords';
import { Gauge } from './Gauge';
import { fromStart, isWhole } from './heardFacts';
import { Asked, Hearing, Resting, Step, Told, ToldKeys, Typing, Waiting } from './Moments';
import { Pad } from './Pad';
import { Paper } from './Paper';
import { Past } from './Past';
import { People } from './People';
import { useMeasuring } from './useMeasuring';
import { EMPTY_BOOK, ME, readingsOf, type Book, type Person, type Reading } from './vitalsFacts';
import { WeekPage } from './WeekPage';

/**
 * "Presión y azúcar": a reading said out loud goes to a brass instrument that says what it means, for whom, and what to do
 * next. It keeps them, a person at a time, and makes the sheet a doctor reads. Nothing leaves the phone.
 */
type Page = 'dial' | 'past' | 'people' | 'paper' | 'week';

export function Vitals({ onBack, with: start }: ToolProps) {
  const [book, setBook] = useLocal<Book>('medidas', EMPTY_BOOK);
  const [who, setWho] = useLocal('medidas-quien', ME);
  const [page, setPage] = useState<Page>('dial');
  // What they came with is only for the first time the dial is seen.
  const [began] = useState(() => fromStart(start));
  const [seen, setSeen] = useState(false);
  const [atOnce, setAtOnce] = useState(false);
  const person = book.people.find(({ id }) => id === who) ?? book.people[0]!;
  const go = (next: Page) => { setSeen(true); setAtOnce(false); setPage(next); };
  const back = () => go('dial');
  if (page === 'people') return <People book={book} setBook={setBook} chosen={person.id} onChoose={(id) => { setWho(id); back(); }} onBack={back} />;
  if (page === 'past') return <Past book={book} setBook={setBook} person={person} onPaper={() => go('paper')} onBack={back} />;
  if (page === 'paper') return <Paper book={book} person={person} onBack={back} />;
  if (page === 'week') return <WeekPage book={book} person={person} onMeasure={() => { back(); setAtOnce(true); }} onPaper={() => go('paper')} onBack={back} />;
  return <Dial key={person.id} book={book} setBook={setBook} person={person} start={seen ? null : began} atOnce={atOnce} go={go} onBack={onBack} />;
}

type DialProps = { book: Book; setBook: (change: (before: Book) => Book) => void; person: Person; start: ReturnType<typeof fromStart>; atOnce: boolean; go: (page: Page) => void; onBack: () => void };
function Dial({ book, setBook, person, start, atOnce, go, onBack }: DialProps) {
  const [loud, setLoud] = useLocal('medidas-voz', true);
  const [town] = useTown();
  const { say, hush } = useVoice();
  const measuring = useMeasuring({ book, setBook, person, start, atOnce, loud, say });
  const { heard, moment, first } = measuring;
  const ambulance = countryOf(town?.code).urgent[0]!.number;
  const mine = readingsOf(book, person.id, heard.kind);
  const told = moment.at === 'told' ? mine.find(({ id }) => id === moment.id) : undefined;
  const last = moment.at === 'rest' && !moment.ask && !moment.problem ? mine[0] : undefined;
  const reading = told ?? last;
  const means = reading ? toldOf(reading, person, book.readings) : null;
  const shown = faceOf({ reading, measuring, person });
  const leave = () => { hush(); measuring.leave(); };
  // The phone's own "back" first leaves what was begun.
  const back = () => (moment.at === 'rest' && !moment.ask && !moment.problem ? onBack() : leave());
  const name = person.name || W.me;
  return (
    <Room title={W.title} onBack={back} page={moment.at === 'steps' ? `steps ${moment.step}` : moment.at}
      action={(
        <>
          <Pressable accessibilityRole="button" accessibilityLabel={`${W.people}: ${name}`} hitSlop={4} onPressIn={tap} onPress={() => { leave(); go('people'); }} style={({ pressed }) => [obsidian, styles.person, pressed && kit.quietDown]}>
            <Icon name="company" size={20} tint={ink.gold} /><Text numberOfLines={1} maxFontSizeMultiplier={1.2} style={[words.body, styles.name]}>{name}</Text>
          </Pressable>
          <VoiceKey voice={loud} onVoice={() => { if (loud) hush(); setLoud(!loud); }} />
        </>
      )}
      stage={<Gauge {...shown.shown} big={shown.big} word={means?.title ?? shown.word} tone={means?.tone ?? null} label={[shown.said, means?.title ?? shown.word].filter(Boolean).join('. ')} />}
      footer={<Foot measuring={measuring} means={means} ambulance={ambulance} onDone={leave} />}>
      {moment.at === 'rest' ? <Resting measuring={measuring} last={last} book={book} person={person} go={(page) => { leave(); go(page); }} /> : null}
      {moment.at === 'hearing' ? <Hearing kind={heard.kind} half={measuring.half} /> : null}
      {moment.at === 'typing' ? <Typing kind={heard.kind} onBeyond={measuring.beyond} /> : null}
      {moment.at === 'asked' ? <Asked heard={heard} typed={moment.typed} answering={measuring.answering} person={person} onSet={measuring.set} onPerson={(more) => setBook((before) => ({ ...before, people: before.people.map((one) => (one.id === person.id ? { ...one, ...more } : one)) }))} /> : null}
      {moment.at === 'told' && told && means ? <Told reading={told} means={means} name={name} ambulance={ambulance} onWeek={() => { leave(); go('week'); }} /> : null}
      {moment.at === 'waits' ? <Waiting why={moment.wait.why} first={first !== null} ambulance={ambulance} onLeave={leave} /> : null}
      {moment.at === 'steps' ? <Step text={HOW[heard.kind][moment.step]!} at={moment.step} of={HOW[heard.kind].length} /> : null}
    </Room>
  );
}

/** What the instrument shows now: what is being heard, minutes that go by, or the last thing it was told. */
function faceOf({ reading, measuring, person }: { reading?: Reading; measuring: ReturnType<typeof useMeasuring>; person: Person }): { shown: Shown; big: string; word: string; said: string } {
  const { heard, moment, seconds, part } = measuring;
  if (moment.at === 'waits') return { shown: shownWait(moment.wait.why, part), big: clockOf(seconds), word: '', said: clockOf(seconds) };
  const measure = reading ?? heard;
  const whole = isWhole(measure);
  return { shown: shownOf(measure, person), big: partly(measure), word: moment.at === 'hearing' && !whole ? W.listening : KIND_WORDS[measure.kind].unit, said: whole ? saidOf(measure) : partly(measure) };
}

type Foot = { measuring: ReturnType<typeof useMeasuring>; means: ReturnType<typeof toldOf> | null; ambulance: string; onDone: () => void };
/** Under the thumb: only what this moment needs, and never more than one thing in gold. */
function Foot({ measuring, means, ambulance, onDone }: Foot) {
  const { heard, moment, hears } = measuring;
  const whole = isWhole(heard);
  if (moment.at === 'typing') return <Pad onDigit={(digit) => measuring.press(moment.digits + digit)} onErase={() => measuring.press(moment.digits.slice(0, -1))} onNext={measuring.typed} ready={whole} />;
  if (moment.at === 'asked') return (
    <>
      <Gold label={W.yes} icon="check" onPress={() => { if (whole) measuring.save(heard); }} />
      <Quiet label={W.no} icon="pencil" onPress={measuring.type} />
    </>
  );
  if (moment.at === 'told' && means) return <ToldKeys meaning={means.key} ambulance={ambulance} onBegin={measuring.begin} onDone={onDone} />;
  if (moment.at === 'waits') return <Quiet label={moment.wait.why === 'rest' ? W.rested : W.skip} icon="next" onPress={measuring.skip} />;
  if (moment.at === 'steps') return <Gold label={W.onward} icon="check" onPress={() => measuring.step(moment.step + 1)} />;
  if (!hears) return <Gold label={W.type} icon="pencil" onPress={measuring.type} />;
  return (
    <View style={styles.foot}>
      <Keys>
        <Key icon="pencil" label={W.type} onPress={measuring.type} />
        {moment.at === 'hearing' ? <Key large icon="square" label={W.enough} onPress={measuring.enough} /> : <Key large icon="mic" label={W.speak} onPress={() => { measuring.listen(); }} />}
        <Key icon="clock" label={W.withMe} onPress={measuring.stepByStep} />
      </Keys>
    </View>
  );
}

const styles = StyleSheet.create({
  person: { minHeight: 46, maxWidth: 190, flexShrink: 1, borderRadius: 15, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 13 },
  name: { flexShrink: 1, color: ink.title },
  foot: { paddingVertical: 4 },
});
