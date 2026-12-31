import { useRef, useState } from 'react';
import { Keyboard, Text, View } from 'react-native';
import { Choice, Field, Gold, Heading, Note, Quiet, Slab, Switch, Waiting } from '../hub/kit';
import { ink, words } from '../hub/material';
import { ask, useServer } from '../hub/server';
import { useAuth } from '../../../mobile/src/business/auth';
import { Job, Personal, visit, type Desk, type Tab, type Act } from './Personal';
import { Profile } from './Profile';
import { PlaceField, type Town } from '../hub/PlaceField';
import { board as w, work as d } from '../words/workBoard';
import { boardQuery, clear, fields, readable, searchUrl, type Offer } from './boardFacts';

const areas = [{value:'',label:d.all},...fields.map((value,index)=>({value,label:d.fields[index]!}))];

export function WorkBoard({active}:{active:boolean}) {
  const auth = useAuth();
  return <Board key={auth.member?.yayId ?? auth.status} active={active} signed={auth.status === 'signed_in'}
    signIn={auth.status === 'signed_out' ? () => void auth.signIn() : undefined}/>;
}

function Board({signed,active,signIn}:{signed:boolean; active:boolean; signIn?:()=>void}) {
  const [tab, choose] = useState<Tab>('board');
  const [item, show] = useState<Offer|null>(null);
  const [town, pick] = useState<Town|null>(null);
  const [more, expand] = useState(false);
  const [alerts, enable] = useState(false);
  const [busy, wait] = useState(false);
  const [notice, say] = useState('');
  const lock = useRef(false);
  const { data, reload, message } = useServer<Desk>(active && signed ? '/work' : null);
  const desk = signed && Array.isArray(data?.saved) ? data : null;
  // Keep the original search, including the exact area and page, while a member opens an offer.
  const [watch, selectWatch] = useState('');
  const [savedPage, savedTurn] = useState(1);
  const savedSearch = tab === 'saved' && watch ? desk?.searches.find(s=>s.id===watch) : undefined;
  const savedQuery = savedSearch ? searchUrl(savedSearch.href,savedPage).slice('/work'.length) : '';
  const openSearch = (id:string) => {selectWatch(id);savedTurn(1);say('');};
  const act:Act = async (body, note=d.savedOk, after) => {
    if (lock.current) return;
    lock.current = true; wait(true); say('');
    try {
      const result = await ask('/work',body);
      if (result.ok) { say(note); after?.(); } else say(result.message);
      reload();
    } finally { lock.current=false; wait(false); }
  };
  const profile = () => choose('profile');
  const tabs:Tab[] = ['board','matches','saved','jobs','profile','hiring'];
  const [draft, edit] = useState(clear);
  const [filters, apply] = useState(clear);
  const [page, turn] = useState(1);
  const [revision, refresh] = useState(0);
  const query = boardQuery(filters, page);
  const reset = () => { pick(null); edit(clear); apply(clear); turn(1); };
  const submit = () => { Keyboard.dismiss(); apply(draft); say(''); turn(1); refresh(n => n + 1); };
  return (
    <View style={{ gap: 12 }}>
      {signIn && <Quiet label={d.signIn} onPress={signIn}/>}
      {desk && !item && <Choice<Tab> value={tab} options={tabs.map(value=>({value,label:d[value]}))}
        onChange={key=>{ choose(key); openSearch(''); reload(); }} />}
      {!!notice && <Note>{notice}</Note>}
      {busy && <Waiting/>}
      {desk && tab==='profile' ? <>
        {item && <Quiet label={d.back} onPress={()=>choose('board')}/>}
        <Profile finish={()=>{reload();say(d.savedProfile);choose(item?'board':'matches');}}/>
      </> : desk && item ? <>
        <Quiet label={d.back} onPress={()=>{show(null);say('');}}/>
        <Job item={item} act={act} profile={profile} desk={desk} busy={busy}/>
      </> : desk && savedSearch ? <>
        <Quiet label={d.backSaved} onPress={()=>openSearch('')}/>
        <Heading>{savedSearch.label}</Heading>
        <Results key={savedQuery} active={active} query={savedQuery} page={savedPage} turn={savedTurn} show={show}/>
      </> : desk && tab!=='board' ? <>
        <Personal tab={tab} openSearch={openSearch} act={act} show={show} profile={profile} desk={desk} busy={busy}/>
        <Quiet label={w.refresh} onPress={reload}/>
      </> : <>
      <Heading>{w.title}</Heading>
      <Field label={w.query} value={draft.q} maxLength={80} returnKeyType="search"
        onSubmitEditing={submit} onChangeText={q => edit({ ...draft, q })} />
      <Switch label={w.remote} value={draft.remote} onChange={remote => edit({ ...draft, remote })} />
      {!more && !!(draft.place || draft.field || draft.employment) && <Text style={words.soft}>
        {[town?.name,draft.field && areas.find(f=>f.value===draft.field)?.label,draft.employment && w.options.find(o=>o.value===draft.employment)?.label].filter(Boolean).join(' · ')}
      </Text>}
      <Quiet label={d.filters+(more?' −':' +')} onPress={()=>expand(!more)}/>
      {more && <>
        <Choice options={w.options} value={draft.employment} onChange={employment => edit({ ...draft, employment })} />
        <Choice label={d.field} options={areas} value={draft.field || ''} onChange={field=>edit({...draft,field})}/>
        <PlaceField key={revision} label={d.city} town={town} onChange={next=>{pick(next);edit({...draft,place:next?.code});}}/>
      </>}
      <Gold label={w.search} onPress={submit} />
      {!!(query || boardQuery(draft, 1)) && <Quiet label={w.reset} onPress={()=>{reset();refresh(n=>n+1);}} />}
      {desk && <>
        <Switch label={d.alert} value={alerts} onChange={enable}/>
        <Quiet label={d.keep} disabled={busy} onPress={()=>{
          submit(); void act({action:'save',query:boardQuery(draft,1),enabled:alerts});
        }}/>
      </>}
      <Note>{w.safety}</Note>
      <Results key={revision + query} active={active} query={query} page={page} turn={turn} show={desk ? show : undefined} />
      {!desk && <>
        {signed && !!message && <Quiet label={w.retry} onPress={reload}/>}
        <Quiet label={w.profile} onPress={visit('/work/profile')} />
        <Quiet label={w.mine} onPress={visit('/work/mine')} />
      </>}
      </>}
      {!desk && <Quiet label={w.post} onPress={visit('/work/posts/new')} />}
      {!desk && <Quiet label={w.employer} onPress={visit('/work/employer')} />}
    </View>
  );
}

type Feed = { items: unknown[]; workSearch?: number; hasMore: boolean };
function Results({ active, query, page, turn, show }: { show?:(o:Offer)=>void; active: boolean; query: string; page: number; turn: (p: number) => void }) {
  const { data, loading, message, reload } = useServer<Feed>(active ? '/feed/work' + query : null);
  if (!active) return null;
  if (loading) return <Waiting />;
  const web = <Quiet label={w.web} onPress={visit('/work' + (query || '?place=all'))} />;
  const now = Date.now();
  const offers = Array.isArray(data?.items) ? data.items.filter((o): o is Offer => readable(o, now)) : null;
  if (message || !data || !offers || (data.items.length && !offers.length)) return (
    <><Note tone="warn">{message || w.failed}</Note><Quiet label={w.retry} onPress={reload} />{web}</>
  );
  if (query && data.workSearch !== 1) return <><Note>{w.legacy}</Note>{web}</>;
  return <>
    {!offers.length && <Note>{query ? w.empty : w.none}</Note>}
    {offers.map(o => {
      const mode = o.mode && Object.hasOwn(w.modes, o.mode) ? w.modes[o.mode] : '';
      const employment = w.options.find(v => v.value === o.employment)?.label;
      const company = [o.employer, o.verified === true && w.verified].filter(Boolean).join(' · ');
      const location = [o.place, mode, employment].filter(Boolean).join(' · ');
      const deadline = o.deadline ? w.until + ' ' + new Date(o.deadline).toLocaleDateString('es-NI') : '';
      const badge = o.featured === true ? w.featured : '';
      return <Slab key={o.id} label={[badge, o.title, o.detail, company, location, deadline, w.more].filter(Boolean).join('. ')}
        onPress={show ? ()=>show(o) : visit('/work/posts/' + o.id)} style={{ gap: 6 }}>
        {!!badge && <Text style={[words.label, { color: ink.gold }]}>{badge}</Text>}
        <Text style={words.heading}>{o.title}</Text>
        <Text style={[words.body, { color: ink.gold }]}>{o.detail}</Text>
        {!!company && <Text style={words.body}>{company}</Text>}
        {!!location && <Text style={words.soft}>{location}</Text>}
        {!!deadline && <Text style={words.label}>{deadline}</Text>}
        <Text style={words.body}>{w.more} →</Text>
      </Slab>;
    })}
    {page > 1 && <Quiet label={w.previous} onPress={() => turn(page - 1)} />}
    {data.hasMore && page < 200 && <Quiet label={w.next} onPress={() => turn(page + 1)} />}
    <Quiet label={w.refresh} onPress={reload} />
  </>;
}
