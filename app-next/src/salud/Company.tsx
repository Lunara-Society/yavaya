import { useState } from 'react';
import { Text, View } from 'react-native';
import { useAuth } from '../../../mobile/src/business/auth';
import { count } from '../alerts/health';
import { done } from '../hub/feel';
import { Gold, Heading, Note, Quiet, Rise, Room, Slab, Switch, Waiting, styles as kit } from '../hub/kit';
import { words } from '../hub/material';
import type { ToolProps } from '../hub/registry';
import { ask, useServer } from '../hub/server';
import { SignedIn } from '../hub/SignIn';
import { H } from '../words/hubs';
import { wordFor } from '../words/lookup';
import { COMPANY as C } from '../words/salud';
import { AskForCompany } from './AskForCompany';
import { CompanyCard } from './CompanyCard';
import type { CompanyState, OpenRequest } from './companyFacts';
import { momentWords } from './companyFacts';
import { KeepCompany } from './KeepCompany';

/**
 * "No vas solo" (platform/docs/COMPANY.md): asking for somebody to come along to a hospital or an
 * appointment, and going along with somebody. What is happening now comes first; the two ways in are
 * the two largest things on the screen.
 */
const EVERY_MS = 20_000;

export function Company({ onBack, open }: ToolProps) {
  const auth = useAuth();
  const [view, setView] = useState<'home' | 'ask' | 'join'>('home');
  const [said, setSaid] = useState<string | null>(null);
  const { data, message, loading, reload } = useServer<CompanyState>(`/company${auth.status === 'signed_in' ? '?mio=1' : ''}`, EVERY_MS);

  const home = (line: string | null) => { setSaid(line); setView('home'); reload(); if (line) done(); };
  if (view === 'ask') return <AskForCompany onBack={() => setView('home')} onDone={() => home(C.asked)} />;
  if (view === 'join') return <KeepCompany me={data?.me ?? null} onBack={() => setView('home')} onDone={() => home(C.joined)} />;

  const start = (next: 'ask' | 'join') => { count(next === 'ask' ? 'company.ask' : 'company.join'); setSaid(null); setView(next); };
  const live = (data?.mine ?? []).filter((item) => item.status !== 'cancelled' && item.status !== 'missed');
  const now = live.filter((item) => item.status !== 'done');
  const past = live.filter((item) => item.status === 'done');
  const step = async (id: string, body: object) => {
    const reply = await ask<object>(`/company/${id}`, body);
    setSaid(reply.ok ? null : reply.message);
    if (reply.ok) done();
    reload();
  };

  return (
    <Room title={C.title} line={C.line} onBack={onBack}>
      {loading && !data ? <Waiting /> : null}
      {!data && message ? <><Note>{message}</Note><Quiet label={H.retry} onPress={reload} /></> : null}
      {said ? <Note>{said}</Note> : null}
      {data && !data.available ? <Note>{C.unavailable}</Note> : null}
      {now.map((item, index) => <Rise key={item.id} order={index}><CompanyCard item={item} step={(body) => step(item.id, body)} onReported={reload} /></Rise>)}
      {data?.available ? (
        <SignedIn why={C.needSignIn}>
          <Rise order={1}>
            <Slab label={C.ask} onPress={() => start('ask')} style={{ paddingVertical: 26 }}>
              <Text style={words.title}>{C.ask}</Text>
              <Text style={words.soft}>{C.askLine}</Text>
            </Slab>
          </Rise>
          {data.me ? (
            <Rise order={2}>
              <Slab>
                <Switch label={C.active} value={data.me.active} onChange={(active) => void ask('/company', { active }, 'PATCH').then(reload)} />
                {data.me.active ? null : <Text style={words.soft}>{C.resting}</Text>}
                <Quiet label={C.editJoin} icon="pen" onPress={() => start('join')} />
              </Slab>
            </Rise>
          ) : (
            <Rise order={2}>
              <Slab label={C.join} onPress={() => start('join')}>
                <Text style={words.heading}>{C.join}</Text>
                <Text style={words.soft}>{C.joinLine}</Text>
              </Slab>
            </Rise>
          )}
          {data.me?.active ? <Requests open={data.open} step={step} /> : null}
          {past.length ? <Heading>{C.yours}</Heading> : null}
          {past.map((item) => <CompanyCard key={item.id} item={item} step={(body) => step(item.id, body)} onReported={reload} />)}
        </SignedIn>
      ) : null}
      {data?.available && data.waiting > 0 && !data.me ? <Text style={words.soft}>{C.waiting(data.waiting)}</Text> : null}
      <Note>{C.notMedical}</Note>
      <Quiet label={C.emergency} icon="phone" onPress={() => open('emergency')} />
    </Room>
  );
}

/** The people looking for company nearby, for whoever signed up to keep it. */
function Requests({ open, step }: { open: OpenRequest[]; step: (id: string, body: object) => Promise<void> }) {
  const [busy, setBusy] = useState<string | null>(null);
  const act = async (id: string, action: string) => { setBusy(id); await step(id, { action }); setBusy(null); };
  return (
    <>
      <Heading>{C.requests}</Heading>
      {open.length === 0 ? <Note>{C.requestsNone}</Note> : null}
      {open.map((request) => (
        <Slab key={request.id}>
          <Text style={words.heading}>{wordFor(C.kind, request.kind)}</Text>
          <Text style={words.body}>{momentWords(request.startsAt)} · {C.hoursShow(request.hours)}</Text>
          <Text style={words.soft}>{[request.town, ...request.needs.map((need) => wordFor(C.need, need))].join(' · ')}</Text>
          {request.offered ? (
            <View style={kit.switchRow}>
              <Text style={[words.soft, kit.grow]}>{C.offered}</Text>
              <Quiet label={C.withdraw} onPress={() => void act(request.id, 'withdraw')} />
            </View>
          ) : request.allowed ? <Gold label={C.offer} busy={busy === request.id} onPress={() => void act(request.id, 'offer')} /> : <Note>{C.notYet}</Note>}
        </Slab>
      ))}
    </>
  );
}
