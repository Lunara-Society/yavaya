import { StyleSheet, Text, View } from 'react-native';
import { Heading, Quiet } from '../hub/kit';
import { ink, words } from '../hub/material';
import { whatsapp } from '../hub/outside';
import { useLocal } from '../local/store';
import { AID } from '../words/aid';
import { fresh, noteLine, type Note } from './aidFacts';

/** What the doctor will ask, and nobody remembers afterwards: at what time, and for how long. It stays on this phone. */
type Trusted = { name: string; phone: string };

export function AidNotes({ notes, onForget }: { notes: readonly Note[]; onForget?: () => void }) {
  const [person] = useLocal<Trusted | null>('confianza', null);
  const mine = fresh(notes, Date.now());
  if (mine.length === 0) return null;
  const lines = mine.map(noteLine);
  return (
    <View style={styles.notes}>
      <Heading>{AID.noted}</Heading>
      {lines.map((line) => <Text key={line} style={[words.body, styles.line]}>{line}</Text>)}
      <Quiet label={person ? AID.sendTo(person.name) : AID.send} icon="share" onPress={() => void whatsapp(AID.sent(lines.join('\n')), person?.phone)} />
      {onForget ? <Quiet label={AID.forget} icon="bin" onPress={onForget} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  notes: { gap: 10 },
  line: { paddingLeft: 14, borderLeftWidth: 2, borderLeftColor: ink.gold },
});
