import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Choice, Field, Gold, Note, Quiet, Slab, Sure, styles as kit } from '../hub/kit';
import { ink, recess, words } from '../hub/material';
import { call, map, share, whatsapp } from '../hub/outside';
import { Report } from '../hub/Report';
import { H } from '../words/hubs';
import { wordFor } from '../words/lookup';
import { COMPANY as C } from '../words/salud';
import { momentWords, type Companion, type CompanyItem } from './companyFacts';

/** One company, as each of the two sees it: how it stands, what to do next, and nothing the other should not have. */
type Props = { item: CompanyItem; step: (body: object) => Promise<void>; onReported: () => void };

const TRACK = ['open', 'matched', 'here', 'done'] as const;
const CODE_DIGITS = 4;
const UPDATES = Object.entries(C.update).map(([value, label]) => ({ value, label }));

export function CompanyCard({ item, step, onReported }: Props) {
  const [busy, setBusy] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [code, setCode] = useState('');
  const act = async (body: object) => { setBusy(true); await step(body); setBusy(false); };
  const asked = item.role === 'asked';
  const at = TRACK.indexOf(item.status as (typeof TRACK)[number]);
  return (
    <Slab style={styles.card}>
      <Text style={words.heading}>{asked ? wordFor(C.kind, item.kind) : C.going(item.person?.name ?? '')}</Text>
      <Text style={words.body}>{momentWords(item.startsAt)} · {C.hoursShow(item.hours)} · {item.town}</Text>
      <View style={styles.track} accessible accessibilityLabel={wordFor(C.status, item.status)}>
        {TRACK.map((name, index) => <View key={name} style={[styles.stretch, index <= at && styles.reached]} />)}
      </View>
      <Text style={[words.soft, { color: ink.gold }]}>{item.status === 'here' && item.update ? wordFor(C.update, item.update.key) : wordFor(C.status, item.status)}</Text>

      {asked && item.status === 'open' ? <Offers item={item} act={act} busy={busy} /> : null}
      {asked && item.companion && item.status !== 'open' ? <Person who={item.companion} phone={item.companion.phone} /> : null}
      {item.code ? (
        <View style={[recess, styles.code]}>
          <Text style={words.label}>{C.codeTitle}</Text>
          <Text accessibilityLabel={item.code.split('').join(' ')} style={styles.digits}>{item.code}</Text>
          <Text style={[words.soft, styles.centre]}>{C.codeHint}</Text>
        </View>
      ) : null}
      {asked && item.follow && item.status !== 'done' ? (
        <View style={styles.gap}>
          <Quiet label={C.family} icon="share" onPress={() => void share(C.familyWords(item.follow ?? ''))} />
          <Text style={words.label}>{C.familyHint}</Text>
        </View>
      ) : null}

      {!asked && item.person ? (
        <View style={styles.gap}>
          {item.person.place ? <Text style={words.body}>{item.person.place}</Text> : null}
          {item.person.note ? <Note>{item.person.note}</Note> : null}
          <Reach phone={item.person.phone} />
          {item.person.place ? <Quiet label={C.map} icon="route" onPress={() => void map(`${item.person?.place}, ${item.town}`)} /> : null}
        </View>
      ) : null}
      {!asked && item.status === 'matched' ? (
        <View style={styles.gap}>
          <Field label={C.enterCode} value={code} keyboardType="number-pad" maxLength={CODE_DIGITS} onChangeText={setCode} />
          <Gold label={C.arrive} busy={busy} disabled={code.length < CODE_DIGITS} onPress={() => void act({ action: 'arrive', code })} />
        </View>
      ) : null}
      {!asked && item.status === 'here' ? <Choice label={C.tellFamily} options={UPDATES} value={item.update?.key ?? null} onChange={(update) => void act({ action: 'update', update })} /> : null}
      {item.status === 'here' ? <Sure label={C.finish} ask={C.finishAsk} yes={H.yes} no={H.no} onYes={() => void act({ action: 'finish' })} /> : null}
      {item.status === 'done' ? (item.thanked ? <Text style={words.soft}>{C.thankedDone}</Text> : <Gold label={C.thank} icon="heart" busy={busy} onPress={() => void act({ action: 'thank' })} />) : null}
      {item.status === 'open' || item.status === 'matched' ? (
        <Sure label={asked ? C.cancelOwn : C.cancelGoing} ask={asked ? C.cancelOwnAsk : C.cancelGoingAsk} yes={H.yes} no={H.no} tone="warn" onYes={() => void act({ action: 'cancel' })} />
      ) : null}
      {item.companion || !asked ? <Quiet label={C.report} icon="flag" onPress={() => setReporting(true)} /> : null}
      {reporting ? <Report kind={asked ? 'companion' : 'company_request'} id={item.id} yayId={item.companion?.yayId ?? null} onClose={(blocked) => { setReporting(false); if (blocked) onReported(); }} /> : null}
    </Slab>
  );
}

function Offers({ item, act, busy }: { item: CompanyItem; act: (body: object) => Promise<void>; busy: boolean }) {
  if (item.offers.length === 0) return <Text style={words.soft}>{C.offersNone}</Text>;
  return (
    <View style={styles.gap}>
      <Text style={words.body}>{C.offersTitle(item.offers.length)}</Text>
      {item.offers.map((who) => (
        <View key={who.id} style={styles.offer}>
          <Person who={who} />
          <Sure label={C.choose(who.name)} ask={C.chooseAsk(who.name)} yes={busy ? '…' : H.yes} no={H.no} onYes={() => void act({ action: 'choose', companionId: who.id })} />
        </View>
      ))}
    </View>
  );
}

/** What is really known of somebody, and what they say of themselves, kept apart. */
function Person({ who, phone = null }: { who: Companion; phone?: string | null }) {
  const since = new Date(who.since).toLocaleDateString('es', { month: 'long', year: 'numeric' });
  return (
    <View style={styles.gap}>
      <Text style={words.heading}>{who.name}</Text>
      <Text style={words.soft}>{[C.since(since), who.phoneVerified ? C.phoneVerified : C.phoneNot, C.times(who.times), C.thanked(who.thanks)].filter(Boolean).join('. ')}.</Text>
      {who.about ? <Text style={words.body}>{who.about}</Text> : null}
      {who.skills.length ? <Text style={words.soft}>{C.says} {who.skills.map((skill) => wordFor(C.skill, skill).toLowerCase()).join(', ')}</Text> : null}
      {who.pay === 'free' ? null : <Text style={words.soft}>{[wordFor(C.pay, who.pay), who.priceText].filter(Boolean).join(' · ')}</Text>}
      {phone ? <Reach phone={phone} /> : null}
    </View>
  );
}

const Reach = ({ phone }: { phone: string }) => (
  <View style={kit.pair}>
    <View style={kit.grow}><Quiet label={C.call} icon="phone" onPress={() => void call(phone)} /></View>
    <View style={kit.grow}><Quiet label={C.write} icon="voice" onPress={() => void whatsapp('', phone)} /></View>
  </View>
);

const styles = StyleSheet.create({
  card: { gap: 14, paddingVertical: 22 },
  gap: { gap: 10 },
  track: { flexDirection: 'row', gap: 5 },
  stretch: { flex: 1, height: 4, borderRadius: 2, backgroundColor: 'rgba(233,207,150,0.16)' },
  reached: { backgroundColor: ink.gold },
  offer: { gap: 10, paddingTop: 14, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: ink.line },
  code: { alignItems: 'center', gap: 4, padding: 18 },
  digits: { fontSize: 58, lineHeight: 66, letterSpacing: 14, marginLeft: 14, color: ink.title, fontVariant: ['tabular-nums'], fontWeight: '300' },
  centre: { textAlign: 'center' },
});
