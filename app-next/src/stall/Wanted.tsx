import { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useAuth } from '../../../mobile/src/business/auth';
import { mayAlert } from '../alerts/local';
import { done, wrong } from '../hub/feel';
import { Field, Gold, Heading, Note, Quiet, Room, Waiting, styles as kit } from '../hub/kit';
import { ink, words } from '../hub/material';
import { PlaceField, type Town } from '../hub/PlaceField';
import type { ToolProps } from '../hub/registry';
import { ask, useServer } from '../hub/server';
import { SignedIn } from '../hub/SignIn';
import { driver } from '../roxi/driver';
import { marketWords as M } from '../words/market';
import { ALERTS, WANTED as W } from '../words/shared';

/** "Lo busco": what the member is waiting for somebody to sell. The server matches it; the phone says so. */
type Search = { id: string; query: string | null; category: string | null; town: string | null; fresh: number };
const SHORTEST = 3;

export function Wanted({ open, onBack, with: start }: ToolProps) {
  const auth = useAuth();
  const { data, message, loading, reload } = useServer<{ items: Search[] }>(auth.status === 'signed_in' ? '/searches' : null);
  const [query, setQuery] = useState(start?.slice(0,80) ?? '');
  const [town, setTown] = useState<Town | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const saving = useRef(false);
  const save = async () => {
    if (saving.current) return;
    if (!town && data?.items.some(item => !item.town && !item.category &&
        item.query?.trim().toLowerCase() === query.trim().toLowerCase())) return setProblem(M.savedAlert);
    if (query.trim().length < SHORTEST) { wrong(); return setProblem(W.short); }
    saving.current = true;
    setBusy(true);
    const reply = await ask('/searches', { query: query.trim(), placeCode: town?.code });
    saving.current = false;
    setBusy(false);
    if (!reply.ok) return setProblem(reply.message);
    done();
    setQuery('');
    // Asked here, where its use is plain: an alert is the whole point of a search that waits.
    setProblem((await mayAlert(true)) ? null : ALERTS.denied);
    reload();
  };
  const see = async (item: Search) => { await ask('/searches', { seen: item.id }); driver.show({ kind: 'shop', query: item.query || [item.category,item.town].filter(Boolean).join(' ') }); };
  const remove = async (id: string) => { await ask('/searches', { id }, 'DELETE'); reload(); };
  return (
    <Room title={W.title} line={W.line} onBack={onBack}>
      <SignedIn>
        <Field label={W.what} value={query} placeholder={W.placeholder} maxLength={80} onChangeText={(text) => { setProblem(null); setQuery(text); }} />
        <PlaceField label={W.place} town={town} onChange={next=>{setTown(next);setProblem(null);}} />
        <Gold label={W.save} icon="bell" busy={busy} onPress={() => void save()} />
        <Quiet label="Pedir ofertas en Lo Busco" onPress={() => open('trade', 'new:' + query.trim())} />
        {problem ? <Note tone="warn">{problem}</Note> : null}
        <Heading>{W.list}</Heading>
        {loading && !data ? <Waiting /> : null}
        {message && !data ? <Note tone="warn">{message}</Note> : null}
        {data && data.items.length === 0 ? <Note>{W.none}</Note> : null}
        {data?.items.map((item) => (
          <View key={item.id} style={styles.row}>
            <View style={kit.grow}>
              <Text style={words.body}>{item.query || item.category || item.town}</Text>
              <Text style={[words.label, item.fresh > 0 && { color: ink.gold }]}>{[item.fresh > 0 ? W.fresh(item.fresh) : W.waiting, item.town ?? W.anywhere].join(' · ')}</Text>
            </View>
            <Quiet label={W.see} onPress={() => void see(item)} />
            <Quiet label={W.remove} onPress={() => void remove(item.id)} />
          </View>
        ))}
      </SignedIn>
    </Room>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: ink.line } });
