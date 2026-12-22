import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { done } from '../hub/feel';
import { Choice, Gold, Note, Quiet, Rise, Room, styles as kit } from '../hub/kit';
import { words } from '../hub/material';
import { whatsapp } from '../hub/outside';
import { print, sharePdf } from '../hub/paper';
import { readLocal } from '../local/store';
import { EMPTY_BOOK as NO_CARE, type CareBook } from '../salud/careFacts';
import { H } from '../words/hubs';
import { VITALS as W } from '../words/vitals';
import { PERIODS, type Period } from './chartFacts';
import { messageOf, sheetHtml, sheetOf, type Section } from './paperFacts';
import { ME, type Book, type Person } from './vitalsFacts';

/** The sheet for the doctor, as it will be printed: seen here first, and then sent wherever they want. */
const FIRST = 6;
const made = () => W.made(new Date().toLocaleDateString('es', { day: 'numeric', month: 'long', year: 'numeric' }));

export function Paper({ book, person, onBack }: { book: Book; person: Person; onBack: () => void }) {
  const [period, setPeriod] = useState<Period>('month');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  // The medicines on this phone are those of who holds it.
  const [medicines] = useState(() => (person.id === ME ? readLocal<CareBook>('cuidado', NO_CARE).medicines : []));
  const sheet = sheetOf(book, person, medicines, period, Date.now());
  const empty = sheet.sections.length === 0;
  const send = async () => {
    setBusy(true);
    const worked = await sharePdf(sheetHtml(sheet, made()), W.heading);
    setBusy(false);
    if (worked) done();
    setProblem(worked ? null : H.failed);
  };
  return (
    <Room title={W.paper} onBack={onBack} footer={<Gold label={W.share} icon="share" busy={busy} disabled={empty} onPress={() => void send()} />}>
      <Choice options={PERIODS.map((value) => ({ value, label: W.periods[value] }))} value={period} onChange={setPeriod} />
      <Rise>
        <View style={styles.paper}>
          <Text style={styles.title}>{W.heading}</Text>
          <Text style={styles.text}>{sheet.who}</Text>
          {empty ? <Text style={styles.text}>{W.nothing}</Text> : null}
          {sheet.sections.map((section) => <Part key={section.kind} section={section} />)}
          {sheet.takes.length ? <View style={styles.part}><Text style={styles.name}>{W.takes}</Text>{sheet.takes.map((one) => <Text key={one} style={styles.text}>{one}</Text>)}</View> : null}
          <Text style={styles.foot}>{made()}</Text>
        </View>
      </Rise>
      {problem ? <Note tone="warn">{problem}</Note> : null}
      {empty ? null : (
        <View style={kit.pair}>
          <View style={kit.grow}><Quiet label="WhatsApp" icon="voice" onPress={() => void whatsapp(messageOf(sheet))} /></View>
          <View style={kit.grow}><Quiet label={W.printIt} icon="page" onPress={() => void print(sheetHtml(sheet, made()))} /></View>
        </View>
      )}
      <Text style={words.label}>{W.notDiagnosis}</Text>
    </Room>
  );
}

function Part({ section: { title, unit, summary, count, rows } }: { section: Section }) {
  return (
    <View style={styles.part}>
      <Text style={styles.name}>{title} <Text style={styles.small}>{unit} · {W.measured(count)}</Text></Text>
      <View style={styles.means}>{summary.map(({ name, value }) => <View key={name} style={styles.mean}><Text style={styles.value}>{value}</Text><Text style={styles.small}>{name}</Text></View>)}</View>
      {rows.slice(0, FIRST).map(({ day, hour, value, note }, i) => (
        <View key={`${day} ${hour} ${i}`} style={styles.row}><Text style={[styles.text, styles.when]}>{day}, {hour}</Text><Text style={[styles.text, styles.number]}>{value}</Text><Text style={[styles.small, kit.grow]}>{note}</Text></View>
      ))}
      {rows.length > FIRST ? <Text style={styles.small}>{W.andMore(rows.length - FIRST)}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  paper: { backgroundColor: '#F6F1E6', borderRadius: 6, padding: 20, gap: 10, boxShadow: '0 18px 30px rgba(0,0,0,0.55)' },
  title: { fontFamily: 'serif', fontSize: 25, lineHeight: 31, color: '#17140E' },
  part: { gap: 5, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#D8D0BE' },
  name: { fontFamily: 'serif', fontSize: 19, lineHeight: 25, color: '#17140E' },
  text: { fontSize: 15, lineHeight: 21, color: '#2A261D' },
  small: { fontFamily: undefined, fontSize: 13, lineHeight: 18, color: '#5C5545' },
  means: { flexDirection: 'row', flexWrap: 'wrap', gap: 20, paddingVertical: 4 },
  mean: { flexShrink: 1 },
  value: { fontSize: 27, lineHeight: 33, fontWeight: '300', color: '#17140E' },
  row: { flexDirection: 'row', alignItems: 'baseline', gap: 10 },
  when: { width: 158 },
  number: { width: 62, fontWeight: '700', fontVariant: ['tabular-nums'] },
  foot: { fontSize: 12.5, lineHeight: 17, color: '#6B6352', marginTop: 6 },
});
