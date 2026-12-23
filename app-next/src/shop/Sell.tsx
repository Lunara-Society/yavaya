import * as Crypto from 'expo-crypto';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { apiRequest } from '../../../mobile/src/business/api';
import { useAuth } from '../../../mobile/src/business/auth';
import { LISTING_CATEGORIES, LISTING_CONDITIONS } from '../../../mobile/src/roxi/tools';
import { count } from '../alerts/health';
import { done, tick, wrong } from '../hub/feel';
import { Icon } from '../hub/icons';
import { Agree, Choice, Field, Gold, Note, Quiet, Room, Sure, styles as kit } from '../hub/kit';
import { ink, words } from '../hub/material';
import { PhotoStrip, type Photo } from '../hub/photos';
import { PlaceField, useTown, type Town } from '../hub/PlaceField';
import { sendForm } from '../hub/server';
import { SignedIn } from '../hub/SignIn';
import { forgetLocal, useLocal } from '../local/store';
import { driver } from '../roxi/driver';
import { forgetPhotos, onPhoto, shownPhotos } from '../roxi/photos';
import { S } from '../strings';
import { H } from '../words/hubs';
import { SELL as W } from '../words/shared';
import { signOf } from '../work/moneyFacts';
import { DESCRIPTION_MAX, TITLE_MAX, moneyFor, readPasted } from './paste';
import { EMPTY_SELL, describe, isEmpty, missingIn, withTitle, type SellDraft } from './sellDraft';

/**
 * Selling in twenty seconds: a photo, what it is, the price. The town is the last one used, the kind
 * of thing comes from its name, and everything else is there for who wants it. What is written stays
 * on the phone until it is published. Roxi may fill it in (driver); only the member's tap publishes,
 * through the same route and rules as the website (platform/src/app/api/mercadito/listings).
 *
 * With `behalf`, it is "Padrino del barrio": the same form for a neighbour's product, with their
 * name, their phone and their permission.
 */
type Props = { fields: Record<string, string>; onClose: () => void; behalf?: boolean };
type Neighbour = { name: string; phone: string; consent: boolean };

/** The server's MERCADITO_RULES.maxPhotos; the server checks it again. */
const MOST_PHOTOS = 6;
const DRAFT = 'vender';
const NEIGHBOUR_DRAFT = 'padrino';
const PRICE_FONT = 34;
/** Anything that is not part of a price. Matches "C$ " in "C$ 4,500"; never matches digits, "." or ",". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%5B%5E%5Cd.%2C%5D */
const NOT_PRICE = /[^\d.,]/g;

/** The town Roxi found, by its id. */
async function townById(id: string): Promise<Town | null> {
  const reply = await apiRequest(`/api/places?id=${encodeURIComponent(id)}`);
  const place = (reply.body as { places?: Array<{ id: string; code: string; name: string; context: string; currencyCode: string | null }> } | null)?.places?.[0];
  return place ? { id: place.id, code: place.code, name: place.name, context: place.context, currency: place.currencyCode ?? 'USD' } : null;
}

export function Sell({ fields, onClose, behalf = false }: Props) {
  const auth = useAuth();
  const given = Object.keys(fields).length > 0;
  const fromShare = fields.from === 'share';
  const ready = fields.from === 'ready';
  // Roxi always says what it is; a tool that only worked out a price, or a message shared from WhatsApp, does not speak for her.
  const byRoxi = given && Boolean(fields.title) && !fromShare && !ready;
  const name = behalf ? NEIGHBOUR_DRAFT : DRAFT;
  const [draft, setDraft] = useLocal<SellDraft>(name, EMPTY_SELL);
  const [resumed] = useState(() => !given && !isEmpty(draft));
  const [photos, setPhotos] = useState<Photo[]>(() => shownPhotos());
  const [shared, setShared] = useState(() => (fromShare || !given) && shownPhotos().length > 0);
  const [town, setTown] = useTown();
  const [neighbour, setNeighbour] = useState<Neighbour>({ name: '', phone: '', consent: false });
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const change = (part: Partial<SellDraft>) => { setProblem(null); setDraft((before) => ({ ...before, ...part })); };

  useEffect(() => { count('sell.start'); forgetPhotos(); }, []);
  // A photo that arrives while the form is open, shared from another app or shown to Roxi, goes in with the others.
  useEffect(() => onPhoto(() => {
    const arrived = shownPhotos();
    forgetPhotos();
    setShared(true);
    setPhotos((before) => [...before, ...arrived.filter((photo) => !before.some((kept) => kept.uri === photo.uri))].slice(0, MOST_PHOTOS));
  }), []);
  // What Roxi heard goes in over the draft, for the member to check.
  useEffect(() => {
    if (!given) return;
    setDraft((before) => ({ ...withTitle(before, fields.title ?? before.title), ...pick(fields) }));
    const arrive = async () => { const found = fields.locationId ? await townById(fields.locationId) : null; if (found) setTown(found); };
    void arrive();
  }, [given, fields, setDraft, setTown]);

  const currency = moneyFor(draft.currency, town?.currency);
  // Cars and houses are priced in dollars all over the region: one tap on the money changes it.
  const swap = town && town.currency !== 'USD' ? () => { tick(); change({ currency: currency === 'USD' ? town.currency : 'USD' }); } : undefined;
  const missing = missingIn(draft, photos.length, town !== null) ?? (behalf && !(neighbour.name.trim() && neighbour.phone.trim() && neighbour.consent) ? 'behalf' : null);

  const publish = async () => {
    if (missing || !town) { wrong(); if (missing === 'category') setMore(true); return setProblem(W.missing[missing ?? 'place']!); }
    setBusy(true);
    setProblem(null);
    const reply = await sendForm<{ id: string }>('/api/mercadito/listings', {
      mode: 'create', listingId: Crypto.randomUUID(), title: draft.title.trim(), description: describe(draft, S.conditions[draft.condition] ?? ''), price: draft.price, currency, category: draft.category, condition: draft.condition, locationId: town.id,
      ...(behalf ? { behalfName: neighbour.name.trim(), behalfPhone: neighbour.phone.trim(), behalfConsent: '1' } : {}),
    }, photos);
    setBusy(false);
    if (!reply.ok) { wrong(); return setProblem(reply.status === 0 ? W.failed : reply.message); }
    done();
    count('sell.done');
    setDraft(EMPTY_SELL);
    forgetLocal(name);
    driver.show({ kind: 'listing', id: reply.data.id }, true);
  };
  const clear = () => { setDraft(EMPTY_SELL); setPhotos([]); setProblem(null); };

  return (
    <Room title={behalf ? W.behalfTitle : W.title} line={behalf ? W.behalfLine : W.line} onBack={onClose}
      footer={<SignedIn why={W.signIn}><Gold label={busy ? W.publishing : W.publish} busy={busy} onPress={() => void publish()} /></SignedIn>}>
      {byRoxi ? <Note>{W.roxi}</Note> : null}
      {shared ? <Note>{W.shared}</Note> : null}
      {ready ? <Note>{W.ready}</Note> : null}
      {resumed ? <Note>{W.draft}</Note> : null}
      <PhotoStrip photos={photos} most={MOST_PHOTOS} onChange={(next) => { setProblem(null); setPhotos(next); }} first={W.first} hint={W.firstHint} />
      <Field label={W.name} value={draft.title} placeholder={W.namePlaceholder} maxLength={TITLE_MAX} onChangeText={(title) => { setProblem(null); setDraft((before) => withTitle(before, title)); }} />
      <Price value={draft.price} currency={currency} onCurrency={swap} onChange={(price) => change({ price })} />
      <PlaceField label={W.place} town={town} onChange={(next) => { setProblem(null); setTown(next); }} />
      {behalf ? <NeighbourFields value={neighbour} onChange={(next) => { setProblem(null); setNeighbour(next); }} /> : null}
      <Quiet label={more ? W.less : W.more} icon={more ? 'minus' : 'plus'} onPress={() => setMore((now) => !now)} />
      {more ? <Details draft={draft} change={change} setDraft={setDraft} /> : null}
      {problem ? <Note tone="warn">{problem}</Note> : null}
      {auth.status === 'signed_in' && !isEmpty(draft) ? <Sure label={W.discard} ask={W.discardAsk} yes={H.yes} no={H.no} onYes={clear} /> : null}
    </Room>
  );
}

/** The fields Roxi sent that the form knows, without the empty ones. */
const pick = (fields: Record<string, string>): Partial<SellDraft> => ({
  ...(fields.price ? { price: fields.price, currency: fields.currency } : {}),
  ...(fields.description ? { description: fields.description } : {}),
  ...(fields.category ? { category: fields.category, guessed: false } : {}),
  ...(fields.condition ? { condition: fields.condition } : {}),
});

/** The price, large: it is the first thing a buyer looks for, so it is the first thing a seller sees. */
function Price({ value, currency, onCurrency, onChange }: { value: string; currency: string; onCurrency?: () => void; onChange: (price: string) => void }) {
  return (
    <View style={styles.price}>
      <Pressable accessibilityRole="button" accessibilityLabel={W.money(currency)} disabled={!onCurrency} onPress={onCurrency} hitSlop={12} style={styles.money}>
        <Text style={[words.heading, styles.currency]}>{signOf(currency)}</Text>
        {onCurrency ? <Icon name="swap" size={14} /> : null}
      </Pressable>
      <Field label={W.price} value={value} keyboardType="decimal-pad" maxLength={12} onChangeText={(text) => onChange(text.replace(NOT_PRICE, ''))} style={kit.grow} inputStyle={styles.amount} />
    </View>
  );
}

function NeighbourFields({ value, onChange }: { value: Neighbour; onChange: (next: Neighbour) => void }) {
  return (
    <>
      <Field label={W.behalfName} value={value.name} maxLength={60} onChangeText={(name) => onChange({ ...value, name })} />
      <Field label={W.behalfPhone} value={value.phone} maxLength={24} keyboardType="phone-pad" placeholder="8888 7777" onChangeText={(phone) => onChange({ ...value, phone })} />
      <Agree label={W.behalfConsent} value={value.consent} onChange={(consent) => onChange({ ...value, consent })} />
      <Note>{W.behalfNote}</Note>
    </>
  );
}

function Details({ draft, change, setDraft }: { draft: SellDraft; change: (part: Partial<SellDraft>) => void; setDraft: (next: (before: SellDraft) => SellDraft) => void }) {
  const [pasted, setPasted] = useState<string | null>(null);
  const [nothing, setNothing] = useState(false);
  const categories = useMemo(() => LISTING_CATEGORIES.map((value) => ({ value, label: S.categories[value] ?? value })), []);
  const conditions = useMemo(() => LISTING_CONDITIONS.map((value) => ({ value, label: S.conditions[value] ?? value })), []);
  const fill = () => {
    const read = readPasted(pasted ?? '');
    if (Object.keys(read).length === 0) return setNothing(true);
    setDraft((before) => ({ ...withTitle(before, read.title ?? before.title), ...pick(read as Record<string, string>) }));
    setPasted(null);
  };
  return (
    <>
      <Choice label={W.category} options={categories} value={draft.category || null} onChange={(category) => change({ category, guessed: false })} />
      {draft.category && draft.guessed ? <Text style={words.label}>{W.guessed}</Text> : null}
      <Choice label={W.condition} options={conditions} value={draft.condition || null} onChange={(condition) => change({ condition })} />
      <Field label={W.description} value={draft.description} placeholder={W.descriptionPlaceholder} multiline maxLength={DESCRIPTION_MAX} onChangeText={(description) => change({ description })} />
      {pasted === null ? <Quiet label={W.paste} icon="page" onPress={() => { setNothing(false); setPasted(''); }} /> : (
        <>
          <Field label={W.paste} value={pasted} placeholder={W.pastePlaceholder} multiline maxLength={DESCRIPTION_MAX} onChangeText={setPasted} autoFocus />
          <Quiet label={W.pasteFill} icon="check" onPress={fill} />
        </>
      )}
      {nothing ? <Note tone="warn">{W.pasteNothing}</Note> : null}
    </>
  );
}

const styles = StyleSheet.create({
  price: { flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
  money: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingBottom: 15 },
  currency: { color: ink.gold },
  amount: { fontSize: PRICE_FONT, lineHeight: 42, fontWeight: '300', color: ink.title, fontVariant: ['tabular-nums'] },
});
