import * as Crypto from 'expo-crypto';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { apiRequest } from '../../../mobile/src/business/api';
import { useAuth } from '../../../mobile/src/business/auth';
import { tap } from '../hub/feel';
import { Icon } from '../hub/icons';
import { Field, Gold, Note, Quiet, Room, Slab, styles as kit, Waiting } from '../hub/kit';
import { ink, words } from '../hub/material';
import { SignedIn } from '../hub/SignIn';
import { S } from '../strings';
import { TOOLS } from '../words/hubs';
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

  if (auth.status !== 'signed_in') return <Room title={S.fiadoTitle} line={TOOLS.fiado!.line} onBack={onBack}><SignedIn why={S.fiadoSignIn}>{null}</SignedIn></Room>;

  if (open) {
    return <PersonPage id={open} onBack={() => { setOpen(null); void load(); }} />;
  }

  if (adding) return <AddPerson onDone={(saved) => { setAdding(false); if (saved) void load(); }} />;
  return (
    <Room title={S.fiadoTitle} line={TOOLS.fiado!.line} onBack={onBack} footer={failed ? undefined : <Gold label={S.fiadoAddPerson} icon="plus" onPress={() => setAdding(true)} />}>
      {book.owed.length > 0 ? <Sum label={S.fiadoTotalLabel} amount={book.owed.map((balance) => balance.label).join(' + ')} /> : null}
      {loading && book.people.length === 0 ? <Waiting /> : null}
      {failed ? <><Note tone="warn">{S.fiadoError}</Note><Quiet label={S.shopRetry} onPress={() => void load()} /></> : null}
      {!loading && !failed && book.people.length === 0 ? <Note>{S.fiadoEmpty}</Note> : null}
      {book.people.map((person) => <PersonRow key={person.id} person={person} onOpen={() => setOpen(person.id)} />)}
    </Room>
  );
}

/** Money that is owed, as large as it matters. */
function Sum({ label, amount }: { label: string; amount: string }) {
  return (
    <View accessible accessibilityLabel={`${label}: ${amount}`} style={styles.sum}>
      <Text style={words.label}>{label}</Text>
      <Text style={styles.amount} numberOfLines={1} adjustsFontSizeToFit>{amount}</Text>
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
    <Slab label={`${person.name}, ${standing(person)}`} onPress={onOpen}>
      <View style={styles.row}>
        <View style={kit.grow}>
          <Text style={words.heading} numberOfLines={1}>{person.name}</Text>
          {person.lastDay ? <Text style={words.label}>{S.fiadoLast(person.lastDay)}</Text> : null}
        </View>
        <Text style={[words.body, styles.standing, owes && styles.owes]}>{standing(person)}</Text>
      </View>
    </Slab>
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
    <Room title={S.fiadoAddPerson} onBack={() => onDone(false)} footer={<Gold label={S.fiadoSave} icon="check" busy={busy} disabled={!name.trim()} onPress={() => void save()} />}>
      <Field label={S.fiadoName} value={name} onChangeText={setName} placeholder={S.fiadoNamePlaceholder} maxLength={NAME_MAX} autoFocus />
      <Field label={S.fiadoPhone} value={phone} onChangeText={setPhone} placeholder={S.fiadoPhonePlaceholder} keyboardType="phone-pad" maxLength={PHONE_MAX} />
      {note ? <Note tone="warn">{note}</Note> : null}
    </Room>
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

  if (!person) {
    return (
      <Room title={S.fiadoTitle} onBack={onBack} backLabel={S.fiadoBack}>
        {loading ? <Waiting /> : <><Note tone="warn">{failed ? S.fiadoError : S.fiadoFailed}</Note><Quiet label={S.shopRetry} onPress={() => void load()} /></>}
      </Room>
    );
  }
  const debts = owing(person);
  return (
    <Room title={person.name} onBack={onBack} backLabel={S.fiadoBack}>
      {debts.length > 0 ? <Sum label={S.fiadoOwesLabel} amount={debts.map((balance) => balance.label).join(' + ')} /> : <Text style={words.soft}>{standing(person)}</Text>}
      {note ? <Note tone="warn">{note}</Note> : null}
      {writing ? (
        <Entry kind={writing} onDone={async (body) => {
          if (!body) return setWriting(null);
          if (await act(body)) setWriting(null);
        }} />
      ) : (
        <View style={kit.pair}>
          <View style={kit.grow}><Quiet label={S.fiadoOwed} icon="plus" onPress={() => setWriting('owed')} /></View>
          <View style={kit.grow}><Quiet label={S.fiadoPaid} icon="check" onPress={() => setWriting('paid')} /></View>
        </View>
      )}
      {reminder && !writing ? <Gold label={S.fiadoRemind} icon="phone" onPress={() => void Linking.openURL(reminder)} /> : null}
      {debts.length > 0 && !person.phone ? <Text style={words.label}>{S.fiadoRemindNoPhone}</Text> : null}
      <View>{page?.lines.map((line) => <LineRow key={line.id} line={line} onVoid={() => crossOut(line)} />)}</View>
      <Pressable accessibilityRole="button" onPressIn={tap} onPress={() => forget(person)} style={styles.forget}><Text style={[words.label, styles.forgetText]}>{S.fiadoForget}</Text></Pressable>
    </Room>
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
    <Slab>
      <Text style={words.heading}>{kind === 'owed' ? S.fiadoOwed : S.fiadoPaid}</Text>
      <Field label={S.fiadoAmount} value={amount} onChangeText={setAmount} placeholder={S.fiadoAmountPlaceholder} keyboardType="decimal-pad" maxLength={AMOUNT_MAX} autoFocus />
      {kind === 'owed' ? <Field label={S.fiadoNote} value={what} onChangeText={setWhat} placeholder={S.fiadoNotePlaceholder} maxLength={NOTE_MAX} /> : null}
      <Gold label={S.fiadoSave} icon="check" busy={busy} disabled={!amount.trim()} onPress={() => void save()} />
      <Quiet label={S.fiadoCancel} onPress={() => void onDone(null)} />
    </Slab>
  );
}

function LineRow({ line, onVoid }: { line: Line; onVoid: () => void }) {
  const said = line.kind === 'owed_to_me' ? S.fiadoLineOwed(line.label) : S.fiadoLinePaid(line.label);
  return (
    <View style={[styles.line, line.voided && styles.lineVoid]}>
      <View style={kit.grow}>
        <Text style={[words.body, line.kind === 'paid_to_me' && styles.owes, line.voided && styles.struck]}>{said}</Text>
        <Text style={words.label}>{line.note ? `${line.day} · ${line.note}` : line.day}</Text>
      </View>
      {line.voided ? <Text style={words.label}>{S.fiadoVoided}</Text> : (
        <Pressable accessibilityRole="button" accessibilityLabel={`${S.fiadoVoid}: ${said}`} onPressIn={tap} onPress={onVoid} style={styles.cross}><Text style={words.label}>{S.fiadoVoid}</Text></Pressable>
      )}
    </View>
  );
}

/** The way into the book from "Mis anuncios": one quiet card above the listings. */
export function FiadoCard({ onOpen }: { onOpen: () => void }) {
  return (
    <Slab label={S.fiadoOpen} onPress={onOpen}>
      <View style={styles.row}>
        <Icon name="page" size={24} />
        <View style={kit.grow}><Text style={words.heading}>{S.fiadoOpen}</Text><Text style={words.label}>{S.fiadoOpenHint}</Text></View>
        <Icon name="next" size={20} />
      </View>
    </Slab>
  );
}

const styles = StyleSheet.create({
  sum: { gap: 2 },
  amount: { ...words.number, color: ink.gold },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  standing: { color: ink.soft, fontVariant: ['tabular-nums'] },
  owes: { color: ink.gold },
  line: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: ink.line },
  lineVoid: { opacity: VOID_OPACITY },
  struck: { textDecorationLine: 'line-through' },
  cross: { minHeight: TAP_MIN, justifyContent: 'center', paddingHorizontal: 12 },
  forget: { alignSelf: 'center', minHeight: TAP_MIN, justifyContent: 'center', paddingHorizontal: 16 },
  forgetText: { textDecorationLine: 'underline' },
});
