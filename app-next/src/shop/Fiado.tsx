import * as Crypto from 'expo-crypto';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Linking, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { apiRequest } from '../../../mobile/src/business/api';
import { useAuth } from '../../../mobile/src/business/auth';
import { color, radius, space, type } from '../design/tokens';
import { S } from '../strings';
import { owing, readBook, readPage, reminderLink, type Book, type Line, type Page, type Person } from './fiado';

/** The smallest comfortable tap target on a phone. */
const TAP_MIN = 44;
/** A crossed-out line stays readable, but plainly not counting. */
const VOID_OPACITY = 0.5;
/** Long enough for "Doña Rosa de la esquina", as the server keeps it. */
const NAME_MAX = 60;
const NOTE_MAX = 200;
const PHONE_MAX = 20;
const AMOUNT_MAX = 14;

const API = '/api/mobile/v1/fiado';

type Reply = { ok: boolean; body: unknown };
const messageOf = (reply: Reply) => (reply.body as { message?: string } | null)?.message ?? S.fiadoFailed;

/**
 * "La libreta del fiado": who buys on credit at the member's shop and how much each owes
 * (platform src/server/domains/roxi/fiado.ts). The server keeps the book on the member's
 * account, sums it, and seals the names; the app writes what the member says and shows what
 * the server answers. The reminder opens the member's WhatsApp with the words written; they
 * send it themselves.
 */
export function Fiado({ onBack }: { onBack: () => void }) {
  const auth = useAuth();
  const [book, setBook] = useState<Book>({ people: [], owed: [], currency: null });
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [adding, setAdding] = useState(false);
  const [open, setOpen] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setFailed(false);
    const reply = await apiRequest(API);
    setLoading(false);
    if (!reply.ok) return setFailed(true);
    setBook(readBook(reply.body));
  }, []);

  useEffect(() => {
    if (auth.status === 'signed_in') void load();
  }, [auth.status, load]);

  if (auth.status !== 'signed_in') {
    return (
      <View style={styles.center}>
        <Text style={styles.body}>{S.fiadoSignIn}</Text>
        <Pressable accessibilityRole="button" onPress={() => void auth.signIn('google')} style={styles.primary}>
          <Text style={styles.primaryText}>{S.googleSignIn}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={onBack} style={styles.pill}><Text style={styles.pillText}>{S.shopBack}</Text></Pressable>
      </View>
    );
  }

  if (open) {
    return <PersonPage id={open} onBack={() => { setOpen(null); void load(); }} />;
  }

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" onPress={onBack} style={styles.back}><Text style={styles.backText}>{S.shopBack}</Text></Pressable>
        <Text style={styles.title}>{S.fiadoTitle}</Text>
        <Pressable accessibilityRole="button" onPress={() => setAdding(true)} style={styles.pill}>
          <Text style={styles.pillText}>{S.fiadoAddPerson}</Text>
        </Pressable>
      </View>
      {book.owed.length > 0 ? <Text style={styles.total}>{S.fiadoTotal(book.owed.map((balance) => balance.label).join(' + '))}</Text> : null}
      {adding ? <AddPerson onDone={(saved) => { setAdding(false); if (saved) void load(); }} /> : null}
      <FlatList
        data={book.people}
        keyExtractor={(person) => person.id}
        contentContainerStyle={styles.list}
        refreshing={loading && book.people.length > 0}
        onRefresh={() => void load()}
        renderItem={({ item }) => <PersonRow person={item} onOpen={() => setOpen(item.id)} />}
        ListEmptyComponent={
          loading ? <ActivityIndicator color={color.metal} style={styles.spinner} /> : (
            <View style={styles.center}>
              <Text style={styles.body}>{failed ? S.fiadoError : S.fiadoEmpty}</Text>
              {failed ? (
                <Pressable accessibilityRole="button" onPress={() => void load()} style={styles.primary}>
                  <Text style={styles.primaryText}>{S.shopRetry}</Text>
                </Pressable>
              ) : null}
            </View>
          )
        }
      />
    </View>
  );
}

/** What a person owes, said in words: "Debe C$ 1,300", "Al día", or credit in their favour. */
function standing(person: Person): string {
  const debts = owing(person);
  if (debts.length > 0) return S.fiadoOwes(debts.map((balance) => balance.label).join(' + '));
  const credit = person.balances.filter((balance) => balance.amount < 0);
  return credit.length > 0 ? S.fiadoInFavor(credit.map((balance) => balance.label).join(' + ')) : S.fiadoClear;
}

function PersonRow({ person, onOpen }: { person: Person; onOpen: () => void }) {
  const owes = owing(person).length > 0;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${person.name}, ${standing(person)}`} onPress={onOpen} style={styles.row}>
      <View style={styles.info}>
        <Text style={styles.name} numberOfLines={1}>{person.name}</Text>
        {person.lastDay ? <Text style={styles.meta}>{S.fiadoLast(person.lastDay)}</Text> : null}
      </View>
      <Text style={[styles.standing, owes && styles.standingOwes]}>{standing(person)}</Text>
    </Pressable>
  );
}

function AddPerson({ onDone }: { onDone: (saved: boolean) => void }) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  async function save() {
    setBusy(true);
    setNote(null);
    const reply = await apiRequest(API, { method: 'POST', body: { name, phone } });
    setBusy(false);
    if (!reply.ok) return setNote(messageOf(reply));
    onDone(true);
  }

  return (
    <View style={styles.form}>
      <Text style={styles.label}>{S.fiadoName}</Text>
      <TextInput value={name} onChangeText={setName} placeholder={S.fiadoNamePlaceholder} placeholderTextColor={color.textSecondary} style={styles.input} maxLength={NAME_MAX} autoFocus />
      <Text style={styles.label}>{S.fiadoPhone}</Text>
      <TextInput value={phone} onChangeText={setPhone} placeholder={S.fiadoPhonePlaceholder} placeholderTextColor={color.textSecondary} style={styles.input} keyboardType="phone-pad" maxLength={PHONE_MAX} />
      {note ? <Text style={styles.error} accessibilityLiveRegion="polite">{note}</Text> : null}
      <View style={styles.actions}>
        <Pressable accessibilityRole="button" disabled={busy || !name.trim()} onPress={() => void save()} style={[styles.primary, (busy || !name.trim()) && styles.disabled]}>
          <Text style={styles.primaryText}>{S.fiadoSave}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => onDone(false)} style={styles.pill}><Text style={styles.pillText}>{S.fiadoCancel}</Text></Pressable>
      </View>
    </View>
  );
}

function PersonPage({ id, onBack }: { id: string; onBack: () => void }) {
  const [page, setPage] = useState<Page>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [writing, setWriting] = useState<'owed' | 'paid' | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setFailed(false);
    const reply = await apiRequest(`${API}/${id}`);
    setLoading(false);
    if (!reply.ok) return setFailed(true);
    setPage(readPage(reply.body));
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  async function act(body: Record<string, unknown>): Promise<boolean> {
    setNote(null);
    const reply = await apiRequest(`${API}/${id}`, { method: 'POST', body });
    if (!reply.ok) {
      setNote(messageOf(reply));
      return false;
    }
    await load();
    return true;
  }

  function crossOut(line: Line) {
    Alert.alert(S.fiadoVoid, S.fiadoVoidAsk, [
      { text: S.fiadoCancel, style: 'cancel' },
      { text: S.fiadoVoid, style: 'destructive', onPress: () => void act({ action: 'void', entryId: line.id }) },
    ]);
  }

  async function forgetNow() {
    if (await act({ action: 'forget' })) onBack();
  }

  function forget(person: Person) {
    Alert.alert(S.fiadoForget, S.fiadoForgetAsk(person.name), [
      { text: S.fiadoCancel, style: 'cancel' },
      { text: S.fiadoForget, style: 'destructive', onPress: () => void forgetNow() },
    ]);
  }

  const person = page?.person ?? null;
  const reminder = person ? reminderLink(person, S.fiadoRemindWords) : null;

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" onPress={onBack} style={styles.back}><Text style={styles.backText}>{S.fiadoBack}</Text></Pressable>
        <Text style={styles.title} numberOfLines={1}>{person?.name ?? ''}</Text>
      </View>
      {note ? <Text style={styles.noteBar} accessibilityLiveRegion="polite">{note}</Text> : null}
      {!person && loading ? <ActivityIndicator color={color.metal} style={styles.spinner} /> : null}
      {!person && !loading ? (
        <View style={styles.center}>
          <Text style={styles.body}>{failed ? S.fiadoError : S.fiadoFailed}</Text>
          <Pressable accessibilityRole="button" onPress={() => void load()} style={styles.primary}><Text style={styles.primaryText}>{S.shopRetry}</Text></Pressable>
        </View>
      ) : null}
      {person ? (
        <FlatList
          data={page?.lines ?? []}
          keyExtractor={(line) => line.id}
          contentContainerStyle={styles.list}
          refreshing={loading}
          onRefresh={() => void load()}
          ListHeaderComponent={
            <View style={styles.summary}>
              <Text style={styles.balance}>{standing(person)}</Text>
              {writing ? (
                <Entry kind={writing} onDone={async (body) => {
                  if (!body) return setWriting(null);
                  if (await act(body)) setWriting(null);
                }} />
              ) : (
                <View style={styles.actions}>
                  <Pressable accessibilityRole="button" onPress={() => setWriting('owed')} style={styles.primary}><Text style={styles.primaryText}>{S.fiadoOwed}</Text></Pressable>
                  <Pressable accessibilityRole="button" onPress={() => setWriting('paid')} style={styles.primary}><Text style={styles.primaryText}>{S.fiadoPaid}</Text></Pressable>
                </View>
              )}
              {reminder ? (
                <Pressable accessibilityRole="button" onPress={() => void Linking.openURL(reminder)} style={styles.pill}><Text style={styles.pillText}>{S.fiadoRemind}</Text></Pressable>
              ) : null}
              {!reminder && owing(person).length > 0 && !person.phone ? <Text style={styles.meta}>{S.fiadoRemindNoPhone}</Text> : null}
            </View>
          }
          renderItem={({ item }) => <LineRow line={item} onVoid={() => crossOut(item)} />}
          ListFooterComponent={
            <Pressable accessibilityRole="button" onPress={() => forget(person)} style={styles.forget}><Text style={styles.forgetText}>{S.fiadoForget}</Text></Pressable>
          }
        />
      ) : null}
    </View>
  );
}

/** A debt or a payment being written: the amount as the member types it (the server reads "1.800" and "1,800"), and what it was for. */
function Entry({ kind, onDone }: { kind: 'owed' | 'paid'; onDone: (body: Record<string, unknown> | null) => void | Promise<void> }) {
  const [amount, setAmount] = useState('');
  const [what, setWhat] = useState('');
  // Chosen once for this entry, so a retried tap records it once.
  const [entryId] = useState(() => Crypto.randomUUID());
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    await onDone({ action: kind, amount, note: what, entryId });
    setBusy(false);
  }

  return (
    <View style={styles.form}>
      <Text style={styles.label}>{`${kind === 'owed' ? S.fiadoOwed : S.fiadoPaid} · ${S.fiadoAmount}`}</Text>
      <TextInput value={amount} onChangeText={setAmount} placeholder={S.fiadoAmountPlaceholder} placeholderTextColor={color.textSecondary} style={styles.input} keyboardType="decimal-pad" maxLength={AMOUNT_MAX} autoFocus />
      {kind === 'owed' ? (
        <TextInput value={what} onChangeText={setWhat} placeholder={S.fiadoNotePlaceholder} placeholderTextColor={color.textSecondary} style={styles.input} maxLength={NOTE_MAX} accessibilityLabel={S.fiadoNote} />
      ) : null}
      <View style={styles.actions}>
        <Pressable accessibilityRole="button" disabled={busy || !amount.trim()} onPress={() => void save()} style={[styles.primary, (busy || !amount.trim()) && styles.disabled]}>
          <Text style={styles.primaryText}>{S.fiadoSave}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => void onDone(null)} style={styles.pill}><Text style={styles.pillText}>{S.fiadoCancel}</Text></Pressable>
      </View>
    </View>
  );
}

function LineRow({ line, onVoid }: { line: Line; onVoid: () => void }) {
  const said = line.kind === 'owed_to_me' ? S.fiadoLineOwed(line.label) : S.fiadoLinePaid(line.label);
  return (
    <View style={[styles.line, line.voided && styles.lineVoid]}>
      <View style={styles.info}>
        <Text style={[styles.name, line.voided && styles.struck]}>{said}</Text>
        <Text style={styles.meta}>{line.note ? `${line.day} · ${line.note}` : line.day}</Text>
      </View>
      {line.voided ? <Text style={styles.meta}>{S.fiadoVoided}</Text> : (
        <Pressable accessibilityRole="button" accessibilityLabel={`${S.fiadoVoid}: ${said}`} onPress={onVoid} style={styles.action}><Text style={styles.actionText}>{S.fiadoVoid}</Text></Pressable>
      )}
    </View>
  );
}

/** The way into the book from "Mis anuncios": one quiet card above the listings. */
export function FiadoCard({ onOpen }: { onOpen: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onOpen} style={styles.row}>
      <View style={styles.info}>
        <Text style={styles.name}>{S.fiadoOpen}</Text>
        <Text style={styles.meta}>{S.fiadoOpenHint}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingHorizontal: space[5], paddingVertical: space[3] },
  back: { padding: space[2] },
  backText: { color: color.metal, fontSize: type.button },
  title: { flex: 1, color: color.metal, fontSize: type.button, fontWeight: '600' },
  pill: { alignSelf: 'center', minHeight: TAP_MIN, justifyContent: 'center', borderRadius: radius.pill, borderWidth: 1, borderColor: color.metalSoft, paddingHorizontal: space[4] },
  pillText: { color: color.text, fontSize: type.pill },
  total: { color: color.metal, fontSize: type.status, fontWeight: '600', paddingHorizontal: space[5], paddingBottom: space[2] },
  noteBar: { color: color.void, backgroundColor: color.metal, textAlign: 'center', fontSize: type.pill, fontWeight: '600', paddingVertical: space[2], paddingHorizontal: space[4] },
  list: { paddingHorizontal: space[4], paddingBottom: space[7], gap: space[3] },
  row: { flexDirection: 'row', alignItems: 'center', gap: space[3], minHeight: TAP_MIN, borderRadius: radius.panel, borderWidth: 1, borderColor: color.hairline, backgroundColor: color.glass, padding: space[4] },
  info: { flex: 1, gap: space[1] },
  name: { color: color.text, fontSize: type.status },
  meta: { color: color.textSecondary, fontSize: type.pill },
  standing: { color: color.textSecondary, fontSize: type.pill },
  standingOwes: { color: color.metal, fontWeight: '600' },
  summary: { gap: space[3], paddingBottom: space[3] },
  balance: { color: color.metal, fontSize: type.button, fontWeight: '600' },
  form: { gap: space[2], marginHorizontal: space[4], marginBottom: space[3], padding: space[4], borderRadius: radius.panel, borderWidth: 1, borderColor: color.hairline, backgroundColor: color.glass },
  label: { color: color.textSecondary, fontSize: type.pill },
  input: { minHeight: TAP_MIN, borderRadius: radius.panel, borderWidth: 1, borderColor: color.metalSoft, color: color.text, fontSize: type.status, paddingHorizontal: space[3] },
  error: { color: color.metal, fontSize: type.pill },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
  action: { minHeight: TAP_MIN, justifyContent: 'center', borderRadius: radius.pill, borderWidth: 1, borderColor: color.metalSoft, paddingHorizontal: space[4] },
  actionText: { color: color.text, fontSize: type.pill },
  line: { flexDirection: 'row', alignItems: 'center', gap: space[3], borderRadius: radius.panel, borderWidth: 1, borderColor: color.hairline, padding: space[3] },
  lineVoid: { opacity: VOID_OPACITY },
  struck: { textDecorationLine: 'line-through' },
  forget: { alignSelf: 'center', minHeight: TAP_MIN, justifyContent: 'center', padding: space[4] },
  forgetText: { color: color.textSecondary, fontSize: type.pill, textDecorationLine: 'underline' },
  center: { alignItems: 'center', gap: space[4], padding: space[6] },
  body: { color: color.text, fontSize: type.status, textAlign: 'center' },
  primary: { minHeight: TAP_MIN, justifyContent: 'center', borderRadius: radius.pill, backgroundColor: color.metal, paddingHorizontal: space[6] },
  primaryText: { color: color.void, fontSize: type.button, fontWeight: '600' },
  disabled: { opacity: VOID_OPACITY },
  spinner: { margin: space[5] },
});
