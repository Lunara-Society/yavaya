import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { done, wrong } from '../hub/feel';
import { Dial, Field, Gold, Heading, Note, Quiet, Room, Slab, Sure, Switch, styles as kit } from '../hub/kit';
import { ink, words } from '../hub/material';
import { whatsapp } from '../hub/outside';
import { sharePdf } from '../hub/paper';
import { useTown } from '../hub/PlaceField';
import type { ToolProps } from '../hub/registry';
import { useLocal } from '../local/store';
import { QUOTE as W } from '../words/districts';
import { H } from '../words/hubs';
import { quoteHtml, totalOf, type Quote } from './documents';
import { amountOf, money } from './moneyFacts';

/** "Hacer un presupuesto": a tradesperson's quote, itemised and signed for, from a phone. What does not change (name, trade, phone) is asked once. */
const today = () => new Date().toLocaleDateString('es-NI', { day: 'numeric', month: 'long', year: 'numeric' });
const fresh = (last?: Quote): Quote => ({ id: Date.now().toString(36), you: last?.you ?? '', trade: last?.trade ?? '', phone: last?.phone ?? '', client: '', job: '', items: [], days: 1, valid: 15, half: true, notes: '', day: today() });

export function QuoteTool({ onBack }: ToolProps) {
  const [quotes, setQuotes] = useLocal<Quote[]>('presupuestos', []);
  const [open, setOpen] = useState<string | null>(null);
  const [draft, setDraft] = useState<Quote | null>(quotes.length ? null : fresh());
  const editing = draft ?? quotes.find((quote) => quote.id === open) ?? null;
  const change = (part: Partial<Quote>) => {
    if (!editing) return;
    const next = { ...editing, ...part };
    // The first change makes it one of the member's quotes; before that nothing is kept.
    setQuotes((before) => [next, ...before.filter((quote) => quote.id !== next.id)]);
    setDraft(null);
    setOpen(next.id);
  };
  if (editing) return <Edit quote={editing} change={change} onBack={() => { setDraft(null); setOpen(null); if (quotes.length === 0) onBack(); }} remove={() => { setQuotes((before) => before.filter((quote) => quote.id !== editing.id)); setDraft(null); setOpen(null); }} />;
  return (
    <Room title={W.title} line={W.line} onBack={onBack} footer={<Gold label={W.add} icon="plus" onPress={() => setDraft(fresh(quotes[0]))} />}>
      <Heading>{W.mine}</Heading>
      {quotes.map((quote) => <Slab key={quote.id} label={`${quote.job}. ${quote.client}`} onPress={() => setOpen(quote.id)}><Text style={words.heading}>{quote.job || W.doc}</Text><Text style={words.soft}>{[quote.client, quote.day].filter(Boolean).join(' · ')}</Text></Slab>)}
    </Room>
  );
}

function Edit({ quote, change, onBack, remove }: { quote: Quote; change: (part: Partial<Quote>) => void; onBack: () => void; remove: () => void }) {
  const [town] = useTown();
  const currency = town?.currency ?? 'USD';
  const [what, setWhat] = useState('');
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const total = totalOf(quote);
  const ready = Boolean(quote.you.trim() && quote.client.trim() && quote.items.length);
  const add = () => { const value = amountOf(amount); if (!what.trim() || value <= 0) return wrong(); done(); change({ items: [...quote.items, { what: what.trim(), amount: value }] }); setWhat(''); setAmount(''); };
  const share = async () => {
    if (!ready) { wrong(); return setProblem(W.empty); }
    setBusy(true);
    const worked = await sharePdf(quoteHtml(quote, (value) => money(value, currency), W), `${W.doc} ${quote.client}`);
    setBusy(false);
    setProblem(worked ? null : H.failed);
  };
  const send = () => { if (!ready) { wrong(); return setProblem(W.empty); } void whatsapp(W.words({ you: quote.you, job: quote.job, total: money(total, currency), days: W.daysShow(quote.days), valid: W.daysShow(quote.valid) })); };
  return (
    <Room title={W.title} line={W.line} onBack={onBack} footer={<Gold label={W.share} icon="share" busy={busy} onPress={() => void share()} />}>
      <Field label={W.you} value={quote.you} maxLength={80} onChangeText={(you) => change({ you })} />
      <Field label={W.trade} value={quote.trade} placeholder={W.tradePlaceholder} maxLength={60} onChangeText={(trade) => change({ trade })} />
      <Field label={W.phone} value={quote.phone} keyboardType="phone-pad" maxLength={24} onChangeText={(phone) => change({ phone })} />
      <Field label={W.client} value={quote.client} maxLength={80} onChangeText={(client) => change({ client })} />
      <Field label={W.job} value={quote.job} placeholder={W.jobPlaceholder} multiline maxLength={160} onChangeText={(job) => change({ job })} />
      <Heading>{W.items}</Heading>
      {quote.items.map((item, index) => (
        <View key={`${item.what}${index}`} style={kit.fact}>
          <Text style={[words.body, kit.grow]}>{item.what}</Text>
          <Text style={[words.body, kit.tabular]}>{money(item.amount, currency)}</Text>
          <Quiet label={H.delete} onPress={() => change({ items: quote.items.filter((_, i) => i !== index) })} />
        </View>
      ))}
      <Slab>
        <Field label={W.item} value={what} placeholder={W.itemPlaceholder} maxLength={80} onChangeText={setWhat} />
        <Field label={W.amount} value={amount} keyboardType="decimal-pad" onChangeText={setAmount} />
        <Quiet label={W.addItem} icon="plus" onPress={add} />
      </Slab>
      <View style={styles.total}><Text style={[words.heading, kit.grow]}>{W.total}</Text><Text style={styles.sum}>{money(total, currency)}</Text></View>
      <Switch label={W.half} hint={total > 0 && quote.half ? W.halfLine(money(total / 2, currency)) : undefined} value={quote.half} onChange={(half) => change({ half })} />
      <Dial label={W.days} min={1} max={60} value={quote.days} onChange={(days) => change({ days })} show={W.daysShow} />
      <Dial label={W.valid} min={1} max={60} value={quote.valid} onChange={(valid) => change({ valid })} show={W.daysShow} />
      <Field label={W.notes} value={quote.notes} placeholder={W.notesPlaceholder} multiline maxLength={400} onChangeText={(notes) => change({ notes })} />
      {problem ? <Note tone="warn">{problem}</Note> : null}
      <Quiet label={W.whatsapp} icon="share" onPress={send} />
      <Sure label={H.delete} ask={W.removeAsk} yes={H.yes} no={H.no} tone="warn" onYes={remove} />
    </Room>
  );
}

const styles = StyleSheet.create({
  total: { flexDirection: 'row', alignItems: 'baseline', paddingVertical: 6 },
  sum: { fontSize: 38, lineHeight: 46, fontWeight: '200', color: ink.title, fontVariant: ['tabular-nums'] },
});
