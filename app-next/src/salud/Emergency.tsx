import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { failed } from '../alerts/health';
import { done, press } from '../hub/feel';
import { Icon } from '../hub/icons';
import { Choice, Field, Gold, Heading, Note, Quiet, Rise, Room, Slab, styles as kit } from '../hub/kit';
import { ink, recess, words } from '../hub/material';
import { isHere } from '../hub/medical';
import { call, callShort, whatsapp } from '../hub/outside';
import { useTown } from '../hub/PlaceField';
import type { ToolProps } from '../hub/registry';
import { useLocal } from '../local/store';
import { EMERGENCY as W } from '../words/salud';
import { COUNTRIES, countryOf, type Line } from './emergencyNumbers';

/** "Emergencias": the right number for where the member is, large enough for a shaking hand, without signal and without an account. */
type Trusted = { name: string; phone: string };
/** A phone with its country code has at least this many digits. */
const PHONE_DIGITS = 10;
/** Everything that is not a digit. Matches "+" in "+505"; never matches "5". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%5CD */
const NOT_DIGITS = /\D/g;

export function Emergency({ onBack, open }: ToolProps) {
  const [town] = useTown();
  const [chosen, setChosen] = useState<string | null>(null);
  const country = COUNTRIES.find((item) => item.code === chosen) ?? countryOf(town?.code);
  return (
    <Room title={W.title} line={W.line} onBack={onBack}>
      {country.urgent.map((line, index) => <Rise key={line.number} order={index}><Number line={line} leading={index === 0} /></Rise>)}
      {isHere('aid') ? <Quiet label={W.meanwhile} icon="aid" onPress={() => open('aid')} /> : null}
      <TrustedPerson />
      <Heading>{W.support}</Heading>
      {country.support.length === 0 ? <Note>{W.noSupport}</Note> : null}
      {country.support.map((line) => <Number key={line.number} line={line} />)}
      <Quiet label={W.askCompany} icon="company" onPress={() => open('company')} />
      <Heading>{W.say}</Heading>
      {W.sayLines.map((line, index) => (
        <View key={line} style={styles.step}><Text style={[words.heading, styles.count]}>{index + 1}</Text><Text style={[words.body, kit.grow]}>{line}</Text></View>
      ))}
      <Choice label={W.country} options={COUNTRIES.map((item) => ({ value: item.code, label: item.name }))} value={country.code} onChange={setChosen} />
      <Text style={words.label}>{W.checked}</Text>
    </Room>
  );
}

function Number({ line, leading = false }: { line: Line; leading?: boolean }) {
  const dial = async () => {
    press();
    if (!(await callShort(line.number))) failed('no dialler', 'emergency');
  };
  return (
    <Slab label={`${line.who}. ${line.number}`} onPress={() => void dial()} style={styles.slab}>
      <View style={kit.grow}>
        <Text style={words.body}>{line.who}</Text>
        <Text style={[styles.number, leading && styles.first]} numberOfLines={1} adjustsFontSizeToFit>{line.number}</Text>
        {line.hint ? <Text style={words.label}>{line.hint}</Text> : null}
      </View>
      <View style={[recess, styles.phone]}><Icon name="phone" size={27} weight={1.6} /></View>
    </Slab>
  );
}

function TrustedPerson() {
  const [person, setPerson] = useLocal<Trusted | null>('confianza', null);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(person?.name ?? '');
  const [phone, setPhone] = useState(person?.phone ?? '');
  const digits = phone.replace(NOT_DIGITS, '');
  const save = () => { setPerson({ name: name.trim(), phone: digits }); setEditing(false); done(); };
  return (
    <View style={styles.trusted}>
      <Heading>{W.trusted}</Heading>
      {person && !editing ? (
        <>
          <Gold label={W.tell(person.name)} icon="share" onPress={() => void whatsapp(W.words, person.phone)} />
          <View style={kit.pair}>
            <View style={kit.grow}><Quiet label={W.callThem(person.name)} icon="phone" onPress={() => void call(person.phone)} /></View>
            <View><Quiet label={W.trustedChange} onPress={() => setEditing(true)} /></View>
          </View>
        </>
      ) : (
        <>
          <Text style={words.soft}>{W.trustedLine}</Text>
          <Field label={W.trustedName} value={name} onChangeText={setName} maxLength={40} />
          <Field label={W.trustedPhone} value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="+505 8888 7777" maxLength={24} />
          <Quiet label={W.trustedSave} icon="check" disabled={!name.trim() || digits.length < PHONE_DIGITS} onPress={save} />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  slab: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 14 },
  number: { fontSize: 44, lineHeight: 52, fontWeight: '300', color: ink.title, fontVariant: ['tabular-nums'], letterSpacing: 1 },
  first: { fontSize: 68, lineHeight: 76 },
  phone: { width: 58, height: 58, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  trusted: { gap: 12 },
  step: { flexDirection: 'row', gap: 14, alignItems: 'baseline' },
  count: { color: ink.gold, width: 18, textAlign: 'center' },
});
