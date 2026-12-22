import { StyleSheet, Text, View } from 'react-native';
import { useState } from 'react';
import { forget, mayAlert, remind } from '../alerts/local';
import { done } from '../hub/feel';
import { Icon } from '../hub/icons';
import { Dial, Gold, Note, Quiet, Rise, Room, Slab, Sure } from '../hub/kit';
import { gold, ink, recess, words } from '../hub/material';
import { useLocal } from '../local/store';
import { dayKey, hourWords, minutesOf, timeOf } from '../salud/careFacts';
import { H } from '../words/hubs';
import { VITALS as W } from '../words/vitals';
import { averageOf, halfOf, inWeek, weekDone, weekOf, WEEK_DAYS, written, type Book, type Half, type Person, type Week, type WeekDay } from './vitalsFacts';

/**
 * "A week for the doctor": two readings each morning and each night, for seven days. It is what the Heart Association asks
 * to bring to an appointment. Each lamp is lit when it was measured; the phone reminds of the ones to come.
 */
const HALVES: readonly Half[] = ['morning', 'night'];
const START: Record<Half, string> = { morning: '06:30', night: '20:30' };
const RANGE: Record<Half, readonly [from: string, to: string]> = { morning: ['04:00', '11:30'], night: ['17:00', '23:30'] };
const HALF_HOUR = 30;
const idOf = (person: string) => `medida:${person}:semana:`;

const tomorrow = (): string => { const now = new Date(); return dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)); };

type Props = { book: Book; person: Person; /** To the instrument, already asking for it. */ onMeasure: () => void; onPaper: () => void; onBack: () => void };
export function WeekPage({ book, person, onMeasure, onPaper, onBack }: Props) {
  const [week, setWeek] = useLocal<Week | null>('medidas-semana', null);
  const [hours, setHours] = useLocal<Record<Half, string>>('medidas-horas', START);
  const [warning, setWarning] = useState(false);
  const mine = week?.person === person.id ? week : null;
  const readings = mine ? inWeek(mine, book.readings) : [];
  const days = weekOf(mine ?? { person: person.id, from: tomorrow() }, readings, new Date());
  const lit = weekDone(days);
  const average = averageOf(readings);
  const over = mine !== null && days.every(({ past }) => past);
  const half = halfOf(Date.now());
  // What is asked for now, when it was not done yet.
  const due = mine !== null && days.some(({ today, slots }) => today && slots.some((slot) => slot.half === half && !slot.done));

  const begin = async () => {
    const from = tomorrow();
    if (week) await forget(idOf(week.person));
    setWeek({ person: person.id, from });
    done();
    if (!(await mayAlert(true))) return setWarning(true);
    const ahead = weekOf({ person: person.id, from }, [], new Date());
    await Promise.all(ahead.flatMap(({ date }, day) => HALVES.map((half) => {
      const [hour, minute] = hours[half].split(':').map(Number) as [number, number];
      return remind({ id: `${idOf(person.id)}${day}:${half}`, channel: 'reminders', title: person.name ? `${person.name}: ${W.remindWeek[half]}` : W.remindWeek[half], body: W.remindWeekBody, path: '/salud/presion', when: { kind: 'once', at: new Date(date.getFullYear(), date.getMonth(), date.getDate(), hour, minute) } });
    })));
  };
  const stop = () => { void forget(idOf(person.id)); setWeek(null); };

  return (
    <Room title={W.week} line={W.weekLine} onBack={onBack} footer={mine ? <Now due={due} empty={readings.length === 0} onMeasure={onMeasure} onPaper={onPaper} /> : <Gold label={W.weekStart} icon="sun" onPress={() => void begin()} />}>
      <Rise><Lamps days={days} going={mine !== null} /></Rise>
      {mine ? <Text style={styles.count}>{over ? W.weekReady : W.weekGoes(lit, WEEK_DAYS * HALVES.length)}</Text> : null}
      {average ? <Slab><Text style={words.label}>{W.averages.all} · {W.measured(average.of ?? 1)}</Text><Text style={words.number}>{written(average)}</Text></Slab> : null}
      {warning ? <Note tone="warn">{H.noAlerts}</Note> : null}
      {mine ? <Sure label={W.weekStop} ask={W.weekStopAsk} yes={H.yes} no={H.no} onYes={stop} /> : HALVES.map((half) => (
        <Dial key={half} label={W.averages[half]} min={minutesOf(RANGE[half][0])} max={minutesOf(RANGE[half][1])} step={HALF_HOUR} value={minutesOf(hours[half])} onChange={(at) => setHours((before) => ({ ...before, [half]: timeOf(at) }))} show={(at) => hourWords(timeOf(at))} />
      ))}
      <Note>{W.weekHow}</Note>
    </Room>
  );
}

function Now({ due, empty, onMeasure, onPaper }: { due: boolean; empty: boolean; onMeasure: () => void; onPaper: () => void }) {
  if (!due) return <Gold label={W.paper} icon="page" disabled={empty} onPress={onPaper} />;
  return <><Gold label={W.measureNow} icon="clock" onPress={onMeasure} />{empty ? null : <Quiet label={W.paper} icon="page" onPress={onPaper} />}</>;
}

/** Seven days, a lamp for each morning and one for each night. */
function Lamps({ days, going }: { days: readonly WeekDay[]; going: boolean }) {
  return (
    <Slab style={styles.lamps}>
      {days.map(({ date, today, past, slots }) => {
        const name = date.toLocaleDateString('es', { weekday: 'short' }).replace('.', '');
        return (
          <View key={date.getTime()} accessible accessibilityLabel={`${date.toLocaleDateString('es', { weekday: 'long' })}. ${slots.map(({ half, done: lit }) => `${W.averages[half]}: ${lit ? W.weekLit : W.weekNot}`).join('. ')}`} style={styles.day}>
            <Text maxFontSizeMultiplier={1.1} style={[words.label, today && styles.today]}>{name}</Text>
            {slots.map(({ half, done: lit }) => (
              <View key={half} style={[lit ? gold : recess, styles.lamp, going && past && !lit && styles.missed]}><Icon name={half === 'morning' ? 'sun' : 'moon'} size={20} tint={lit ? ink.onGold : ink.soft} weight={lit ? 2 : 1.5} /></View>
            ))}
          </View>
        );
      })}
    </Slab>
  );
}

const styles = StyleSheet.create({
  lamps: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 12, gap: 4 },
  day: { flex: 1, alignItems: 'center', gap: 9 },
  today: { color: ink.gold, fontWeight: '700' },
  lamp: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  missed: { opacity: 0.45 },
  count: { fontFamily: 'serif', fontSize: 25, lineHeight: 33, color: ink.title, textAlign: 'center' },
});
