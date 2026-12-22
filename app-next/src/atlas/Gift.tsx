import { useState } from 'react';
import { Image, Linking, StyleSheet, Text, View } from 'react-native';
import { apiRequest } from '../../../mobile/src/business/api';
import { done, wrong } from '../hub/feel';
import { Field, Gold, Heading, Note, Quiet, Room, Slab, Sure, Waiting, styles as kit } from '../hub/kit';
import { ink, words } from '../hub/material';
import { PlaceField, type Town } from '../hub/PlaceField';
import type { ToolProps } from '../hub/registry';
import { useServer } from '../hub/server';
import { SignedIn } from '../hub/SignIn';
import { useLocal } from '../local/store';
import { GIFT as W } from '../words/districts';
import { H } from '../words/hubs';

/**
 * "Un regalo desde lejos": somebody abroad picks something a neighbour of their family sells, and the
 * seller delivers it. Yavaya writes the message and keeps track on the phone; the price, the payment
 * and the delivery are between the two of them.
 */
type Offer = { id: string; title: string; detail: string; image: string | null; place: string | null };
type Step = 'talking' | 'paid' | 'delivered';
type Gift = { id: string; item: string; price: string; image: string | null; who: string; step: Step; contact: string };
const NEXT: Record<Step, Step | null> = { talking: 'paid', paid: 'delivered', delivered: null };

/** The seller's WhatsApp with our words in it, from the link the listing already carries. */
function letter(href: string, text: string): string {
  const url = new URL(href);
  url.searchParams.set('text', text);
  return url.toString();
}

export function GiftScreen({ onBack }: ToolProps) {
  const [town, setTown] = useLocal<Town | null>('mi-gente', null);
  const [gifts, setGifts] = useLocal<Gift[]>('regalos', []);
  const [draft, setDraft] = useLocal('regalo', { who: '', where: '', note: '' });
  const [chosen, setChosen] = useState<Offer | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { data, loading } = useServer<{ items: Offer[] }>(town ? `/feed/mercadito?place=${encodeURIComponent(town.code)}` : null);

  const send = async () => {
    if (!chosen) return;
    if (!draft.who.trim() || !draft.where.trim()) { wrong(); return setProblem(W.need); }
    setBusy(true);
    const reply = await apiRequest(`/api/mobile/v1/mercadito/${chosen.id}`);
    setBusy(false);
    const listing = reply.body as { url?: string; contact?: { kind: string; href?: string } | null } | null;
    if (!reply.ok || listing?.contact?.kind !== 'whatsapp' || !listing.contact.href) { wrong(); return setProblem(reply.status === 0 ? H.offline : W.signIn); }
    const contact = letter(listing.contact.href, W.words({ item: chosen.title, price: chosen.detail, who: draft.who.trim(), where: draft.where.trim(), note: draft.note.trim(), link: listing.url ?? '' }));
    setGifts((before) => [{ id: `${chosen.id}-${Date.now()}`, item: chosen.title, price: chosen.detail, image: chosen.image, who: draft.who.trim(), step: 'talking', contact: listing.contact!.href! }, ...before]);
    setDraft((before) => ({ ...before, note: '' }));
    setChosen(null);
    setProblem(null);
    done();
    await Linking.openURL(contact).catch(() => undefined);
  };
  const move = (gift: Gift) => { const step = NEXT[gift.step]; if (!step) return; done(); setGifts((before) => before.map((item) => (item.id === gift.id ? { ...item, step } : item))); };

  if (chosen) {
    return (
      <Room title={chosen.title} line={chosen.detail} onBack={() => setChosen(null)} footer={<SignedIn why={W.signIn}><Gold label={W.ask} icon="share" busy={busy} onPress={() => void send()} /></SignedIn>}>
        {chosen.image ? <Image source={{ uri: chosen.image }} style={styles.large} accessibilityIgnoresInvertColors /> : null}
        <Field label={W.who} value={draft.who} placeholder={W.whoPlaceholder} maxLength={80} onChangeText={(who) => setDraft((before) => ({ ...before, who }))} />
        <Field label={W.where} value={draft.where} placeholder={W.wherePlaceholder} multiline maxLength={240} onChangeText={(where) => setDraft((before) => ({ ...before, where }))} />
        <Field label={W.note} value={draft.note} placeholder={W.notePlaceholder} multiline maxLength={240} onChangeText={(note) => setDraft((before) => ({ ...before, note }))} />
        {problem ? <Note tone="warn">{problem}</Note> : null}
        <Note>{W.safe}</Note>
      </Room>
    );
  }
  return (
    <Room title={W.title} line={W.line} onBack={onBack}>
      {gifts.length ? <Heading>{W.mine}</Heading> : null}
      {gifts.map((gift) => (
        <Slab key={gift.id}>
          <View style={styles.row}>
            {gift.image ? <Image source={{ uri: gift.image }} style={styles.small} accessibilityIgnoresInvertColors /> : null}
            <View style={kit.grow}>
              <Text style={words.body}>{gift.item}</Text>
              <Text style={words.label}>{gift.who}</Text>
              <Text style={[words.label, { color: ink.gold }]}>{W.step[gift.step]}</Text>
            </View>
          </View>
          <Steps step={gift.step} />
          {gift.step === 'delivered' ? <Text style={words.soft}>{W.done}</Text> : (
            <View style={kit.pair}>
              <View style={kit.grow}><Quiet label={W.ask} onPress={() => void Linking.openURL(gift.contact).catch(() => undefined)} /></View>
              <View style={kit.grow}><Quiet label={W.next[gift.step]!} icon="check" onPress={() => move(gift)} /></View>
            </View>
          )}
          <Sure label={H.delete} ask={W.removeAsk} yes={H.yes} no={H.no} onYes={() => setGifts((before) => before.filter((item) => item.id !== gift.id))} />
        </Slab>
      ))}
      <PlaceField label={W.town} town={town} onChange={setTown} />
      {town ? <Heading>{W.pick}</Heading> : null}
      {loading ? <Waiting /> : null}
      {data && data.items.length === 0 ? <Note>{W.none}</Note> : null}
      <View style={styles.grid}>
        {data?.items.map((offer) => (
          <Slab key={offer.id} label={`${offer.title}. ${offer.detail}`} onPress={() => { setProblem(null); setChosen(offer); }} style={styles.offer}>
            {offer.image ? <Image source={{ uri: offer.image }} style={styles.photo} accessibilityIgnoresInvertColors /> : null}
            <View style={kit.grow}><Text style={[words.body, { color: ink.gold }]}>{offer.detail}</Text><Text style={words.body} numberOfLines={2}>{offer.title}</Text></View>
          </Slab>
        ))}
      </View>
      <Note>{W.safe}</Note>
    </Room>
  );
}

/** Three marks on a line: spoken, paid, delivered. */
const Steps = ({ step }: { step: Step }) => (
  <View style={styles.steps} accessible={false}>
    {(['talking', 'paid', 'delivered'] as const).map((item, index, all) => <View key={item} style={[styles.step, index <= all.indexOf(step) && { backgroundColor: ink.gold }]} />)}
  </View>
);

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 14, alignItems: 'center' },
  small: { width: 64, height: 64, borderRadius: 14, backgroundColor: '#11151D' },
  large: { width: '100%', aspectRatio: 1.3, borderRadius: 22, backgroundColor: '#11151D' },
  grid: { gap: 12 },
  offer: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12 },
  photo: { width: 84, height: 84, borderRadius: 16, backgroundColor: '#11151D' },
  steps: { flexDirection: 'row', gap: 6 },
  step: { flex: 1, height: 3, borderRadius: 2, backgroundColor: ink.line },
});
