import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Agree, Choice, Heading, Quiet } from '../hub/kit';
import { useTown } from '../hub/PlaceField';
import { words } from '../hub/material';
import type { ToolProps } from '../hub/registry';
import { useLocal } from '../local/store';
import { COUNTRIES } from '../salud/emergencyNumbers';
import { INTERVIEW as W, RIGHTS } from '../words/interview';

/** What to have ready before an interview, and to stay safe on the way. What was ticked stays on the phone. */
export function Before({ open }: { open: ToolProps['open'] }) {
  const [ready, setReady] = useLocal<string[]>('entrevista-lista', []);
  return (
    <View style={styles.part}>
      <Heading>{W.before}</Heading>
      {W.list.map(({ id, text }) => <Agree key={id} label={text} value={ready.includes(id)} onChange={(on) => setReady((before) => (on ? [...before, id] : before.filter((other) => other !== id)))} />)}
      <Quiet label={W.cv} icon="page" onPress={() => open('cv')} />
      <Quiet label={W.trick} icon="search" onPress={() => open('trick')} />
    </View>
  );
}

/** Central America: where the work may be. */
const NEARBY = COUNTRIES.filter(({ code }) => code in RIGHTS || code === 'bz');

/** What the law of the country where the work is does not let anybody ask for, with the article that says so. */
export function Rights() {
  const [town] = useTown();
  const [code, setCode] = useState<string | null>(town?.code.split('.')[1] ?? null);
  const country = NEARBY.find((one) => one.code === code);
  const rights = country ? RIGHTS[country.code] ?? [] : [];
  return (
    <View style={styles.part}>
      <Heading>{W.rights}</Heading>
      <Choice label={W.country} options={NEARBY.map((one) => ({ value: one.code, label: one.name }))} value={code} onChange={setCode} />
      {country ? <Text style={words.soft}>{rights.length > 0 ? W.rightsIn(country.name) : W.unknown(country.name)}</Text> : null}
      {rights.map(({ say, law }) => (
        <View key={say} style={styles.right}>
          <Text style={words.body}>{say}</Text>
          <Text style={words.label}>{law}</Text>
        </View>
      ))}
      {rights.length > 0 ? <><Text style={words.body}>{W.report}</Text><Text style={words.label}>{W.lawyer}</Text></> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  part: { gap: 12 },
  right: { gap: 3, paddingLeft: 14, borderLeftWidth: 2, borderLeftColor: '#E5B45A' },
});
