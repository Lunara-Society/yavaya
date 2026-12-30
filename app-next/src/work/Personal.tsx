import { useState } from 'react';
import { View, Text } from 'react-native';
import { Field, Gold, Heading, Note, Quiet, Slab, Sure, Waiting } from '../hub/kit';
import { words, ink } from '../hub/material';
import { useServer } from '../hub/server';
import { openPage } from '../links/page';
import { board as b, work as w } from '../words/workBoard';
import { jobUrl, type Offer } from './boardFacts';

type Item = Offer & { status:string; stage?:string; why?:string; applicationId?:string; count?:number; updated?:string };
type Slot = { title:string; applicationId:string; postId:string; revision:string; startsAt:string; status:string; mode:string; employer:boolean };
export type Desk = {
  hasProfile:boolean; saved:Item[]; matches:Item[]; applications:Item[]; posts:Item[]; meetings:Slot[];
  searches:{id:string;label:string;href:string;alerts:boolean}[];
};
export type Tab = 'board'|'matches'|'saved'|'jobs'|'profile'|'hiring';
export type Act = (body:Record<string,unknown>, message?:string, after?:()=>void)=>void;
type Actions = { act:Act; desk:Desk; show:(item:Offer)=>void; profile:()=>void; busy:boolean };
export const visit = (url:string)=>()=>void openPage(url);
const stage = (key:string) => Object.hasOwn(w.stage,key) ? w.stage[key]! : w.status;

function SlotCard({ slot:m, act, busy }: {slot:Slot;act:Act;busy:boolean}) {
  const change = (action:string)=>()=>act({ operation:'interview', action, applicationId:m.applicationId, revision:m.revision });
  return <Slab style={{gap:8}}>
    <Text style={words.heading}>{m.title}</Text>
    <Text style={words.body}>{stage(m.status)} · {w.mode[m.mode]}</Text>
    <Text style={words.soft}>{w.local} · {new Date(m.startsAt).toLocaleString('es-NI')}</Text>
    {!busy && !m.employer && m.status === 'proposed' && <Gold label={w.confirm} onPress={change('accept')}/>}
    {!busy && !m.employer && m.status !== 'requested' && <Quiet label={w.change} onPress={change('change')}/>}
    {!busy && m.status !== 'requested' && <Sure label={w.cancel} ask={w.confirmCancel} no={w.no} yes={w.yes} onYes={change('cancel')}/>}
    <Quiet label={w.webMeet} onPress={visit(jobUrl(m.postId)+'#meet-'+encodeURIComponent(m.applicationId))}/>
  </Slab>;
}

export function Personal({ tab, desk:d, act, show, profile, busy, openSearch }:Actions & {tab:Tab;openSearch:(id:string)=>void}) {
  const cards = (rows:Item[]) => rows.map(p => {
    const open = p.status === 'open' && (!p.deadline || Date.parse(p.deadline)>Date.now());
    return <Slab key={p.id} style={{gap:7}}>
      <Text style={words.heading}>{p.title}</Text>
      <Text style={[words.body,{color:ink.gold}]}>{p.detail} · {p.place}</Text>
      {p.featured === true && <Text style={words.label}>{b.featured}</Text>}
      {!!p.why && <Text style={words.soft}>{p.why}</Text>}
      {!!p.stage && <Text style={words.body}>{stage(p.stage)}</Text>}
      {!!p.updated && <Text style={words.label}>{w.updated} · {new Date(p.updated).toLocaleDateString('es-NI')}</Text>}
      {!open && <Text style={words.soft}>{stage(p.status === 'open' ? 'closed' : p.status)}</Text>}
      {p.count !== undefined && <Text style={words.soft}>{w.applicants} · {p.count}</Text>}
      <Quiet label={b.more} onPress={p.count === undefined && open ? ()=>show(p) : visit(jobUrl(p.id)+(p.count !== undefined ? '#applications' : ''))}/>
      {tab === 'saved' && <Quiet label={w.remove} disabled={busy} onPress={()=>act({action:'bookmark',enabled:false,id:p.id})}/>}
      {!busy && p.applicationId && ['submitted','shortlisted'].includes(p.stage || '') &&
        <Sure label={w.withdraw} ask={w.confirmWithdraw} no={w.no} yes={w.yes} onYes={()=>act({operation:'withdraw', applicationId:p.applicationId})}/>}
    </Slab>;
  });
  const meetings = d.meetings.filter(m=>m.status!=='cancelled' && Date.parse(m.startsAt)>Date.now());
  if(tab==='hiring') return <>
    <Gold label={b.post} onPress={visit('/work/posts/new')}/>
    <Quiet label={b.employer} onPress={visit('/work/employer')}/>
    {!d.posts.length && <Note>{w.noPosts}</Note>}
    {cards(d.posts)}
  </>;
  if(tab==='matches') return <>
    <Note>{!d.hasProfile?w.addProfile:d.matches.length?w.why:w.noMatch}</Note>
    <Quiet label={d.hasProfile?w.edit:w.createProfile} onPress={profile}/>
    {cards(d.matches)}
  </>;
  if(tab==='saved') return <>
    {!d.searches.length && !d.saved.length && <Note>{w.noSaved}</Note>}
    {!!d.searches.length && <Heading>{w.watches}</Heading>}
    {d.searches.map(s=><Slab key={s.id} style={{gap:5}}>
      <Text style={words.body}>{s.label}</Text>
      <Quiet label={w.openSearch} onPress={()=>openSearch(s.id)}/>
      <Quiet label={s.alerts?w.pause:w.resume} disabled={busy} onPress={()=>act({action:'alerts',id:s.id,enabled:!s.alerts})}/>
      {!busy && <Sure label={w.forget} ask={w.confirmForget} no={w.no} yes={w.yes} onYes={()=>act({action:'forget',id:s.id})}/>}
    </Slab>)}
    {!!d.saved.length && <Heading>{w.saved}</Heading>}{cards(d.saved)}
  </>;
  return <>
    {!!meetings.length && <Heading>{w.appointments}</Heading>}
    {meetings.map(m=><SlotCard key={m.revision} slot={m} act={act} busy={busy}/>)}
    <Heading>{w.jobs}</Heading>
    {!d.applications.length && <Note>{w.noJobs}</Note>}
    {cards(d.applications)}

  </>;
}

type Detail = { open:boolean; owned:boolean; stage?:string; description:string; requirements?:string; starter?:string };
export function Job({ item, act, desk, profile, busy }:Omit<Actions,'show'> & {item:Offer}) {
  const {data,loading,message,reload} = useServer<Detail>('/work/offer?id='+encodeURIComponent(item.id));
  const [text,edit] = useState('');
  const [sent,done] = useState(false);
  const saved = desk.saved.some(s=>s.id===item.id);
  const status = sent ? 'submitted' : data?.stage;
  if(loading) return <Waiting/>;
  return <View style={{gap:10}}>
    <Heading>{item.title}</Heading>
    <Text style={[words.body,{color:ink.gold}]}>{item.detail}</Text>
    <Text style={words.soft}>{[item.employer,item.verified && b.verified,item.place].filter(Boolean).join(' · ')}</Text>
    {item.featured === true && <Text style={words.label}>{b.featured}</Text>}
    {!data ? <><Note>{message || b.failed}</Note><Quiet label={b.retry} onPress={reload}/></> : <>
      <Text style={words.body}>{data.description}</Text>
      {!!data.requirements && <><Heading>{w.requirements}</Heading><Text style={words.body}>{data.requirements}</Text></>}
      {!data.open && <Note>{stage('closed')}</Note>}
      {data.open && !data.owned && <Quiet label={saved?w.remove:w.save} disabled={busy} onPress={()=>act({action:'bookmark',id:item.id,enabled:!saved})}/>}
      {!!status && <Note>{stage(status)}</Note>}
      {data.open && !data.owned && !status && (data.starter ? <>
        <Note>{b.safety}</Note>
        {!text && <Quiet label={w.prepare} onPress={()=>edit(data.starter!+' ')}/>}
        <Field label={w.message} value={text} multiline maxLength={2000} hint={text.trim().length+'/2000 · mín. 20'} onChangeText={edit}/>
        {!busy && text.trim().length >= 20 && <Sure label={w.apply} ask={w.consent} yes={w.yes} no={w.no}
          onYes={()=>act({operation:'apply',postId:item.id,message:text.trim()}, w.done, ()=>done(true))}/>}
      </> : <Gold label={w.openProfile} onPress={profile}/>)}
    </>}
    <Quiet label={w.report} onPress={visit(jobUrl(item.id))}/>
  </View>;
}
