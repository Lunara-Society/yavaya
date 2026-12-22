import * as SecureStore from 'expo-secure-store';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { apiRequest } from '../../../mobile/src/business/api';
import { useAuth } from '../../../mobile/src/business/auth';
import { color, radius, space, type } from '../design/tokens';
import { S } from '../strings';
import { PLAN_KEY, callLink, messageLink, planOpen, readContact, readPlan, type Contact, type Plan, type Role } from './meeting';

/** The smallest comfortable tap target on a phone. */
const TAP_MIN = 44;
/** As long as the server keeps a name, and room for a number written with spaces and a country code. */
const NAME_MAX = 60;
const PHONE_MAX = 20;
const PLACE_MAX = 120;
/** A button that cannot be pressed yet stays readable but plainly asleep. */
const DISABLED_OPACITY = 0.5;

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

  if (auth.status !== 'signed_in') {
    return (
      <View style={styles.center}>
        <Text style={styles.body}>{S.meetSignIn}</Text>
        <Pressable accessibilityRole="button" onPress={() => void auth.signIn('google')} style={styles.primary}>
          <Text style={styles.primaryText}>{S.googleSignIn}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => void auth.signIn('any')} style={styles.pill}><Text style={styles.pillText}>{S.mailSignIn}</Text></Pressable>
        <Pressable accessibilityRole="button" onPress={onBack} style={styles.pill}><Text style={styles.pillText}>{S.shopBack}</Text></Pressable>
      </View>
    );
  }

  const ready = contact !== null && !editing && when.trim().length > 0 && where.trim().length > 0;

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" onPress={onBack} style={styles.back}><Text style={styles.backText}>{S.shopBack}</Text></Pressable>
        <Text style={styles.title}>{S.meetTitle}</Text>
      </View>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.body}>{S.meetIntro}</Text>
        <View style={styles.tips}>
          {S.meetTips.map((tip) => <Text key={tip} style={styles.tip}>{`• ${tip}`}</Text>)}
        </View>

        <Text style={styles.label}>{S.meetWhen}</Text>
        <TextInput value={when} onChangeText={setWhen} placeholder={S.meetWhenPlaceholder} placeholderTextColor={color.textSecondary} style={styles.input} maxLength={PLACE_MAX} />
        <Text style={styles.label}>{S.meetWhere}</Text>
        <TextInput value={where} onChangeText={setWhere} placeholder={S.meetWherePlaceholder} placeholderTextColor={color.textSecondary} style={styles.input} maxLength={PLACE_MAX} />

        <Text style={styles.label}>{S.meetContact}</Text>
        {loading ? <ActivityIndicator color={color.metal} style={styles.spinner} /> : null}
        {!loading && failed ? (
          <Pressable accessibilityRole="button" onPress={() => void load()} style={styles.pill}><Text style={styles.pillText}>{`${S.meetError} ${S.shopRetry}`}</Text></Pressable>
        ) : null}
        {!loading && !failed && editing ? (
          <ContactForm initial={contact} onSaved={(saved) => { setContact(saved); setEditing(false); }} onCancel={contact ? () => setEditing(false) : null} />
        ) : null}
        {!loading && !failed && !editing && contact ? (
          <View style={styles.contact}>
            <Text style={styles.contactName}>{contact.name}</Text>
            <Pressable accessibilityRole="button" onPress={() => setEditing(true)} style={styles.pill}><Text style={styles.pillText}>{S.meetContactChange}</Text></Pressable>
          </View>
        ) : null}

        {contact && !editing ? (
          <Pressable accessibilityRole="button" disabled={!ready} onPress={() => void send(contact)} style={[styles.primary, !ready && styles.disabled]}>
            <Text style={styles.primaryText}>{S.meetSend(contact.name)}</Text>
          </Pressable>
        ) : null}
        {sent ? <Text style={styles.body} accessibilityLiveRegion="polite">{S.meetSent}</Text> : null}
      </ScrollView>
    </View>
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

  const ready = name.trim().length > 0 && phone.trim().length > 0 && !busy;
  return (
    <View style={styles.form}>
      <Text style={styles.hint}>{S.meetContactHint}</Text>
      <TextInput value={name} onChangeText={setName} placeholder={S.meetContactNamePlaceholder} placeholderTextColor={color.textSecondary} style={styles.input} maxLength={NAME_MAX} accessibilityLabel={S.meetContactName} />
      <TextInput value={phone} onChangeText={setPhone} placeholder={S.meetContactPhonePlaceholder} placeholderTextColor={color.textSecondary} style={styles.input} keyboardType="phone-pad" maxLength={PHONE_MAX} accessibilityLabel={S.meetContactPhone} />
      {note ? <Text style={styles.error} accessibilityLiveRegion="polite">{note}</Text> : null}
      <View style={styles.row}>
        <Pressable accessibilityRole="button" disabled={!ready} onPress={() => void save()} style={[styles.primary, !ready && styles.disabled]}>
          <Text style={styles.primaryText}>{S.meetContactSave}</Text>
        </Pressable>
        {onCancel ? <Pressable accessibilityRole="button" onPress={onCancel} style={styles.pill}><Text style={styles.pillText}>{S.fiadoCancel}</Text></Pressable> : null}
      </View>
    </View>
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
      <Text style={styles.checkTitle}>{S.meetCheckTitle(plan.title)}</Text>
      <View style={styles.row}>
        <Pressable accessibilityRole="button" onPress={() => { void Linking.openURL(messageLink(plan.contact, S.meetOkWords)); close(); }} style={styles.primary}>
          <Text style={styles.primaryText}>{S.meetCheckOk(plan.contact.name)}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => void Linking.openURL(callLink(plan.contact))} style={styles.pill}>
          <Text style={styles.pillText}>{S.meetCheckCall(plan.contact.name)}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={close} style={styles.pill}><Text style={styles.pillText}>{S.meetCheckClose}</Text></Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingHorizontal: space[5], paddingVertical: space[3] },
  back: { padding: space[2] },
  backText: { color: color.metal, fontSize: type.button },
  title: { flex: 1, color: color.metal, fontSize: type.button, fontWeight: '600' },
  content: { paddingHorizontal: space[5], paddingBottom: space[7], gap: space[3] },
  body: { color: color.text, fontSize: type.status },
  tips: { gap: space[2], padding: space[4], borderRadius: radius.panel, borderWidth: 1, borderColor: color.hairline, backgroundColor: color.glass },
  tip: { color: color.textSecondary, fontSize: type.pill },
  label: { color: color.metal, fontSize: type.pill, fontWeight: '600', marginTop: space[2] },
  hint: { color: color.textSecondary, fontSize: type.pill },
  input: { minHeight: TAP_MIN, borderRadius: radius.panel, borderWidth: 1, borderColor: color.metalSoft, color: color.text, fontSize: type.status, paddingHorizontal: space[3] },
  form: { gap: space[2] },
  contact: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  contactName: { flex: 1, color: color.text, fontSize: type.status },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
  error: { color: color.metal, fontSize: type.pill },
  pill: { alignSelf: 'flex-start', minHeight: TAP_MIN, justifyContent: 'center', borderRadius: radius.pill, borderWidth: 1, borderColor: color.metalSoft, paddingHorizontal: space[4] },
  pillText: { color: color.text, fontSize: type.pill },
  primary: { minHeight: TAP_MIN, justifyContent: 'center', alignItems: 'center', borderRadius: radius.pill, backgroundColor: color.metal, paddingHorizontal: space[6] },
  primaryText: { color: color.void, fontSize: type.button, fontWeight: '600' },
  disabled: { opacity: DISABLED_OPACITY },
  checkIn: { gap: space[2], marginHorizontal: space[4], marginBottom: space[2], padding: space[4], borderRadius: radius.panel, borderWidth: 1, borderColor: color.metalSoft, backgroundColor: color.glass },
  checkTitle: { color: color.metal, fontSize: type.status, fontWeight: '600' },
  center: { alignItems: 'center', gap: space[4], padding: space[6] },
  spinner: { margin: space[3] },
});
