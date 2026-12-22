import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { forget, mayAlert, mayBeExact, remind } from '../alerts/local';
import { DayArc } from '../hub/DayArc';
import { done, wrong } from '../hub/feel';
import { Choice, Dial, Field, Gold, Heading, Note, Quiet, Rise, Room, Slab, Sure, styles as kit } from '../hub/kit';
import { ink, words } from '../hub/material';
import type { ToolProps } from '../hub/registry';
import { useLocal } from '../local/store';
import { H } from '../words/hubs';
import { CARE as W } from '../words/salud';
import { EMPTY_BOOK, clock, dosesFor, hourWords, markDose, minutesOf, timeOf, visitsAhead, type CareBook, type Dose, type Medicine, type Visit } from './careFacts';
import { takeCareStart } from './careStart';
import { dayWords, momentWords } from './companyFacts';

/**
 * "Mis medicinas y citas": what to take today and when, and what is coming, with the phone's own
 * reminders. It never leaves the phone.
 */
const EVERY_MS = 30_000;
const DAY = 1440;
const HALF_HOUR = 30;
const QUARTER = 15;
const HOURS_MS = 3_600_000;
const DAYS_SHOWN = 60;
const EVENING = 19;

const inDays = (days: number): Date => { const today = new Date(); return new Date(today.getFullYear(), today.getMonth(), today.getDate() + days, 12); };
const daysUntil = (date: Date): number => Math.max(0, Math.round((new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12).getTime() - inDays(0).getTime()) / (24 * HOURS_MS)));
const idFor = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** Sets the phone's reminders for one medicine: one a day at each of its hours. */
async function remindMedicine(medicine: Medicine): Promise<void> {
  await forget(`med:${medicine.id}:`);
  await Promise.all(medicine.times.map((time) => {
    const minutes = minutesOf(time);
    return remind({ id: `med:${medicine.id}:${time}`, channel: 'reminders', title: W.remindTitle(medicine.name), body: medicine.dose, path: '/salud/medicinas', when: { kind: 'daily', hour: Math.floor(minutes / 60), minute: minutes % 60 } });
  }));
}

/** An appointment is said twice: the evening before, and two hours before. */
async function remindVisit(visit: Visit): Promise<void> {
  const at = new Date(visit.at);
  const evening = new Date(at.getFullYear(), at.getMonth(), at.getDate() - 1, EVENING);
  const body = [momentWords(visit.at), visit.place].filter(Boolean).join(' · ');
  await remind({ id: `cita:${visit.id}:antes`, channel: 'reminders', title: W.remindVisit(visit.what), body, path: '/salud/medicinas', when: { kind: 'once', at: evening } });
  await remind({ id: `cita:${visit.id}:ya`, channel: 'reminders', title: W.remindVisitSoon(visit.what), body, path: '/salud/medicinas', when: { kind: 'once', at: new Date(at.getTime() - 2 * HOURS_MS) } });
}

export function Care({ onBack, open }: ToolProps) {
  const [book, setBook] = useLocal<CareBook>('cuidado', EMPTY_BOOK);
  // Something read from a paper opens its form already filled in; nothing is kept until it is saved there.
  const [start, setStart] = useState(takeCareStart);
  const [page, setPage] = useState<'today' | 'medicine' | 'visit'>(start ? ('medicine' in start ? 'medicine' : 'visit') : 'today');
  const leave = () => { setStart(null); setPage('today'); };
  const [warning, setWarning] = useState<string | null>(null);

  const allowed = async (exact: boolean) => {
    if (!(await mayAlert(true))) return setWarning(H.noAlerts);
    setWarning(exact && !(await mayBeExact()) ? W.notExact : null);
  };
  const addMedicine = async (medicine: Medicine) => {
    setBook((before) => ({ ...before, medicines: [...before.medicines, medicine] }));
    leave();
    await allowed(true);
    await remindMedicine(medicine);
  };
  const addVisit = async (visit: Visit) => {
    setBook((before) => ({ ...before, visits: [...before.visits, visit] }));
    leave();
    await allowed(false);
    await remindVisit(visit);
  };
  if (page === 'medicine') return <NewMedicine start={start && 'medicine' in start ? start.medicine : null} onBack={leave} onSave={(medicine) => void addMedicine(medicine)} />;
  if (page === 'visit') return <NewVisit start={start && 'visit' in start ? start.visit : null} onBack={leave} onSave={(visit) => void addVisit(visit)} />;
  return (
    <Room title={W.title} line={W.line} onBack={onBack}>
      <Today book={book} setBook={setBook} />
      {warning ? <Note tone="warn">{warning}</Note> : null}
      <Visits book={book} setBook={setBook} open={open} />
      <View style={kit.pair}>
        <View style={kit.grow}><Quiet label={W.addMedicine} icon="pill" onPress={() => setPage('medicine')} /></View>
        <View style={kit.grow}><Quiet label={W.addVisit} icon="clock" onPress={() => setPage('visit')} /></View>
      </View>
      {book.medicines.length ? <Heading>{W.medicines}</Heading> : null}
      {book.medicines.map((medicine) => (
        <View key={medicine.id} style={styles.line}>
          <View style={kit.grow}>
            <Text style={words.body}>{medicine.name}</Text>
            <Text style={words.label}>{[medicine.dose, medicine.times.map(hourWords).join(', ')].filter(Boolean).join(' · ')}</Text>
          </View>
          <Sure label={W.remove} ask={W.removeAsk} yes={H.yes} no={H.no} onYes={() => { void forget(`med:${medicine.id}:`); setBook((before) => ({ ...before, medicines: before.medicines.filter((item) => item.id !== medicine.id) })); }} />
        </View>
      ))}
      <Text style={words.label}>{W.notMedical}</Text>
    </Room>
  );
}

type Changing = { book: CareBook; setBook: (next: (before: CareBook) => CareBook) => void };

function Today({ book, setBook }: Changing) {
  const { width } = useWindowDimensions();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const timer = setInterval(() => setNow(new Date()), EVERY_MS); return () => clearInterval(timer); }, []);
  const doses = useMemo(() => dosesFor(book, now), [book, now]);
  const next = doses.find((dose) => dose.state !== 'taken');
  const mark = (dose: Dose) => { done(); setBook((before) => markDose(before, dose.key, new Date())); };
  const states = { taken: 'done', late: 'late', coming: 'coming' } as const;
  return (
    <>
      <DayArc width={width - 28} now={minutesOf(clock(now))} notches={doses.map((dose) => ({ key: dose.key, minutes: minutesOf(dose.time), state: states[dose.state] }))} />
      {next ? (
        <Rise>
          <Slab style={styles.next}>
            <Text style={[words.label, next.state === 'late' && { color: ink.ember }]}>{next.state === 'late' ? W.late : W.next} · {hourWords(next.time)}</Text>
            <Text style={words.title}>{next.medicine.name}</Text>
            {next.medicine.dose ? <Text style={words.soft}>{next.medicine.dose}</Text> : null}
            {next.state === 'late' ? <Text style={words.label}>{W.lateHint}</Text> : null}
            <Gold label={W.took} icon="check" onPress={() => mark(next)} />
          </Slab>
        </Rise>
      ) : <Note>{W.nothingToday}</Note>}
      {doses.filter((dose) => dose !== next).map((dose) => (
        <View key={dose.key} style={styles.line}>
          <Text style={[words.body, kit.tabular, styles.hour, { color: dose.state === 'late' ? ink.ember : ink.gold }]}>{hourWords(dose.time)}</Text>
          <View style={kit.grow}>
            <Text style={words.body}>{dose.medicine.name}</Text>
            <Text style={words.label}>{dose.takenAt ? W.tookAt(hourWords(dose.takenAt)) : dose.medicine.dose}</Text>
          </View>
          <Quiet label={dose.takenAt ? H.no : W.took} onPress={() => mark(dose)} />
        </View>
      ))}
    </>
  );
}

function Visits({ book, setBook, open }: Changing & { open: ToolProps['open'] }) {
  const ahead = visitsAhead(book, new Date());
  if (ahead.length === 0) return null;
  return (
    <>
      <Heading>{W.visits}</Heading>
      {ahead.map((visit) => (
        <Slab key={visit.id}>
          <Text style={words.heading}>{visit.what}</Text>
          <Text style={words.body}>{momentWords(visit.at)}</Text>
          {visit.place ? <Text style={words.soft}>{visit.place}</Text> : null}
          <Quiet label={W.goWithMe} icon="company" onPress={() => open('company')} />
          <Sure label={W.remove} ask={W.removeAsk} yes={H.yes} no={H.no} onYes={() => { void forget(`cita:${visit.id}:`); setBook((before) => ({ ...before, visits: before.visits.filter((item) => item.id !== visit.id) })); }} />
        </Slab>
      ))}
    </>
  );
}

function NewMedicine({ start, onBack, onSave }: { start: Omit<Medicine, 'id'> | null; onBack: () => void; onSave: (medicine: Medicine) => void }) {
  const [name, setName] = useState(start?.name ?? '');
  const [dose, setDose] = useState(start?.dose ?? '');
  const [at, setAt] = useState(8 * 60);
  const [times, setTimes] = useState<string[]>(start?.times ?? []);
  const [missing, setMissing] = useState(false);
  const add = () => { done(); setTimes((before) => [...new Set([...before, timeOf(at)])].sort((a, b) => minutesOf(a) - minutesOf(b))); };
  const save = () => {
    if (!name.trim() || times.length === 0) { wrong(); return setMissing(true); }
    onSave({ id: idFor(), name: name.trim(), dose: dose.trim(), times });
  };
  return (
    <Room title={W.addMedicine} line={W.notMedical} onBack={onBack} footer={<Gold label={W.save} onPress={save} />}>
      {start ? <Note>{W.fromPaper}</Note> : null}
      <Field label={W.name} value={name} onChangeText={setName} placeholder={W.namePlaceholder} maxLength={60} />
      <Field label={W.dose} value={dose} onChangeText={setDose} placeholder={W.dosePlaceholder} maxLength={80} />
      <Dial label={W.times} min={0} max={DAY - HALF_HOUR} step={HALF_HOUR} value={at} onChange={setAt} show={(minutes) => hourWords(timeOf(minutes))} />
      <Quiet label={W.addTime} icon="plus" onPress={add} />
      {times.length ? <Choice many options={times.map((time) => ({ value: time, label: hourWords(time) }))} value={times} onChange={setTimes} /> : null}
      {missing ? <Note tone="warn">{W.need}</Note> : null}
    </Room>
  );
}

function NewVisit({ start, onBack, onSave }: { start: { at: Date; hasHour: boolean } | null; onBack: () => void; onSave: (visit: Visit) => void }) {
  const [what, setWhat] = useState('');
  const [place, setPlace] = useState('');
  const [day, setDay] = useState(start ? daysUntil(start.at) : 1);
  const [at, setAt] = useState(start ? Math.floor(minutesOf(clock(start.at)) / QUARTER) * QUARTER : 8 * 60);
  const [missing, setMissing] = useState(false);
  const save = () => {
    if (!what.trim()) { wrong(); return setMissing(true); }
    const date = inDays(day);
    date.setHours(Math.floor(at / 60), at % 60, 0, 0);
    onSave({ id: idFor(), what: what.trim(), place: place.trim(), at: date.toISOString() });
  };
  return (
    <Room title={W.addVisit} onBack={onBack} footer={<Gold label={W.save} onPress={save} />}>
      {start ? <Note>{start.hasHour ? W.fromPaper : W.fromPaperNoHour}</Note> : null}
      <Field label={W.what} value={what} onChangeText={setWhat} placeholder={W.whatPlaceholder} maxLength={80} error={missing ? W.needVisit : null} />
      <Field label={W.place} value={place} onChangeText={setPlace} placeholder={W.placePlaceholder} maxLength={120} />
      <Dial label={W.day} min={0} max={Math.max(DAYS_SHOWN, day)} value={day} onChange={setDay} show={(days) => dayWords(inDays(days))} />
      <Dial label={W.hour} min={0} max={DAY - QUARTER} step={QUARTER} value={at} onChange={setAt} show={(minutes) => hourWords(timeOf(minutes))} />
    </Room>
  );
}

const styles = StyleSheet.create({
  next: { gap: 10 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: ink.line },
  hour: { width: 92 },
});
