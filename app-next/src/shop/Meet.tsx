import * as SecureStore from 'expo-secure-store';
import { useCallback, useEffect, useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';
import { apiRequest } from '../../../mobile/src/business/api';
import { useAuth } from '../../../mobile/src/business/auth';
import { Icon } from '../hub/icons';
import { Field, Gold, Heading, Note, Quiet, Room, Slab, styles as kit, Waiting } from '../hub/kit';
import { words } from '../hub/material';
import { SignedIn } from '../hub/SignIn';
import { S } from '../strings';
import { PLAN_KEY, callLink, messageLink, planOpen, readContact, readPlan, type Contact, type Plan, type Role } from './meeting';

/** As long as the server keeps a name, and room for a number written with spaces and a country code. */
const NAME_MAX = 60;
const PHONE_MAX = 20;
const PLACE_MAX = 120;

const API = '/api/mobile/v1/trusted-contact';

/** The phone's secure store can refuse (a locked keystore); the plan is a convenience, so a refusal is ignored. */
async function keepPlan(plan: Plan): Promise<void> {
  try {
    await SecureStore.setItemAsync(PLAN_KEY, JSON.stringify(plan));
  } catch {
    // Without it the app only forgets to ask how it went; the contact has the message.
  }
}

async function keptPlan(): Promise<string | null> {
  try {
    return await SecureStore.getItemAsync(PLAN_KEY);
  } catch {
    return null;
  }
}

async function forgetPlan(): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(PLAN_KEY);
  } catch {
    // Nothing to forget, or the store is locked: the plan expires by itself after the day.
  }
}

/**
 * "Encuentro seguro": the member writes when and where they will meet someone from Mercadito,
 * and the app opens their own WhatsApp with that plan addressed to the person they trust.
 * Nothing is sent by Yavaya. The places are the member's words; the app only says what kind
 * of place is safe, and names no place it has not checked.
 */
export function Meet({ title, role, onBack }: { title: string; role: Role; onBack: () => void }) {
  const auth = useAuth();
  const [contact, setContact] = useState<Contact | null>(null);
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [when, setWhen] = useState('');
  const [where, setWhere] = useState('');
  const [sent, setSent] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setFailed(false);
    const reply = await apiRequest(API);
    setLoading(false);
    if (!reply.ok) return setFailed(true);
    const found = readContact(reply.body);
    setContact(found);
    setEditing(found === null);
  }, []);

  useEffect(() => {
    if (auth.status === 'signed_in') void load();
  }, [auth.status, load]);

  async function send(to: Contact) {
    const plan: Plan = { title, role, when: when.trim(), where: where.trim(), contact: to, savedAt: Date.now() };
    // Kept on the phone so the app can ask later how it went; never sent to Yavaya.
    await keepPlan(plan);
    await Linking.openURL(messageLink(to, S.meetPlanWords(role, to.name, title, plan.when, plan.where)));
    setSent(true);
  }

  if (auth.status !== 'signed_in') return <Room title={S.meetTitle} line={S.meetIntro} onBack={onBack}><SignedIn why={S.meetSignIn}>{null}</SignedIn></Room>;

  const known = !loading && !failed && !editing ? contact : null;
  const ready = when.trim().length > 0 && where.trim().length > 0;
  return (
    <Room title={S.meetTitle} line={S.meetIntro} onBack={onBack}
      footer={known ? <Gold label={S.meetSend(known.name)} icon="phone" disabled={!ready} onPress={() => void send(known)} /> : undefined}>
      {sent ? <Note>{S.meetSent}</Note> : null}
      <Field label={S.meetWhen} value={when} onChangeText={setWhen} placeholder={S.meetWhenPlaceholder} maxLength={PLACE_MAX} />
      <Field label={S.meetWhere} value={where} onChangeText={setWhere} placeholder={S.meetWherePlaceholder} maxLength={PLACE_MAX} />
      <Heading>{S.meetContact}</Heading>
      {loading ? <Waiting /> : null}
      {!loading && failed ? <><Note tone="warn">{S.meetError}</Note><Quiet label={S.shopRetry} onPress={() => void load()} /></> : null}
      {!loading && !failed && editing ? (
        <ContactForm initial={contact} onSaved={(saved) => { setContact(saved); setEditing(false); }} onCancel={contact ? () => setEditing(false) : null} />
      ) : null}
      {known ? (
        <View style={styles.contact}>
          <Icon name="company" size={26} />
          <Text style={[words.heading, kit.grow]}>{known.name}</Text>
          <Quiet label={S.meetContactChange} onPress={() => setEditing(true)} />
        </View>
      ) : null}
      <Slab>
        {S.meetTips.map((tip) => <View key={tip} style={styles.tip}><Icon name="check" size={18} /><Text style={[words.soft, kit.grow]}>{tip}</Text></View>)}
      </Slab>
    </Room>
  );
}

function ContactForm({ initial, onSaved, onCancel }: { initial: Contact | null; onSaved: (contact: Contact) => void; onCancel: (() => void) | null }) {
  const [name, setName] = useState(initial?.name ?? '');
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  async function save() {
    setBusy(true);
    setNote(null);
    const reply = await apiRequest(API, { method: 'POST', body: { name, phone } });
    setBusy(false);
    const saved = readContact(reply.body);
    if (!reply.ok || !saved) return setNote((reply.body as { message?: string } | null)?.message ?? S.meetFailed);
    onSaved(saved);
  }

  const ready = name.trim().length > 0 && phone.trim().length > 0;
  return (
    <>
      <Text style={words.soft}>{S.meetContactHint}</Text>
      <Field label={S.meetContactName} value={name} onChangeText={setName} placeholder={S.meetContactNamePlaceholder} maxLength={NAME_MAX} />
      <Field label={S.meetContactPhone} value={phone} onChangeText={setPhone} placeholder={S.meetContactPhonePlaceholder} keyboardType="phone-pad" maxLength={PHONE_MAX} />
      {note ? <Note tone="warn">{note}</Note> : null}
      <Gold label={S.meetContactSave} busy={busy} disabled={!ready} onPress={() => void save()} />
      {onCancel ? <Quiet label={S.fiadoCancel} onPress={onCancel} /> : null}
    </>
  );
}

/**
 * After the member has told their contact, the shop asks how it went for the rest of the day:
 * one tap writes "all good" to the contact, one calls them. Closing it forgets the plan.
 */
export function MeetCheckIn() {
  const [plan, setPlan] = useState<Plan | null>(null);

  useEffect(() => {
    async function look() {
      const kept = readPlan(await keptPlan());
      setPlan(planOpen(kept, Date.now()) ? kept : null);
    }
    void look();
  }, []);

  function close() {
    setPlan(null);
    void forgetPlan();
  }

  if (!plan) return null;
  return (
    <View style={styles.checkIn} accessibilityLiveRegion="polite">
      <Slab>
        <Text style={words.heading}>{S.meetCheckTitle(plan.title)}</Text>
        <Quiet label={S.meetCheckOk(plan.contact.name)} icon="check" onPress={() => { void Linking.openURL(messageLink(plan.contact, S.meetOkWords)); close(); }} />
        <View style={kit.pair}>
          <View style={kit.grow}><Quiet label={S.meetCheckCall(plan.contact.name)} icon="phone" onPress={() => void Linking.openURL(callLink(plan.contact))} /></View>
          <View style={kit.grow}><Quiet label={S.meetCheckClose} onPress={close} /></View>
        </View>
      </Slab>
    </View>
  );
}

const styles = StyleSheet.create({
  contact: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 56 },
  tip: { flexDirection: 'row', gap: 12, paddingVertical: 4 },
  checkIn: { marginHorizontal: 18, marginBottom: 14 },
});
