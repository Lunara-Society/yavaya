import {useEffect, useState, useSyncExternalStore} from 'react';
import {AppState, Pressable, StyleSheet, Text, View} from 'react-native';
import * as SecureStore from 'expo-secure-store';
import {useAuth} from '../../../mobile/src/business/auth';
import {Icon} from '../hub/icons';
import {Gold, Note, Quiet} from '../hub/kit';
import {ink} from '../hub/material';
import {driver} from '../roxi/driver';
import {STUDIO as W} from '../words/studio';
import {lifetime, planKey, readPlan} from './plan';

// Share a revision, never the user's text, between the stage and the modal.
let revision=0;
const listeners=new Set<()=>void>();
const observe=(fn:()=>void)=>{listeners.add(fn);return ()=>{listeners.delete(fn);};};
const version=()=>revision;
const renew=()=>{revision++;listeners.forEach(fn=>fn());};
let writes=Promise.resolve();
function queue(change:()=>Promise<void>){
  const task=writes.then(change);
  writes=task.catch(()=>undefined);
  return task;
}
function usePlan() {
  const {member,status}=useAuth();
  const key=planKey(status==='signed_in' && member ? String(member.yayId) : undefined);
  const rev=useSyncExternalStore(observe,version);
  const [saved,set]=useState<{key:string;rev:number;item:ReturnType<typeof readPlan>}|null>(null);
  const [error,warn]=useState('');
  const [busy,lock]=useState(false);
  useEffect(()=>{
    if (!key) return;
    let live=true;
    let timeout:ReturnType<typeof setTimeout>;
    const sub=AppState.addEventListener('change',state=>{if(state==='active')renew();});
    void writes.then(()=>SecureStore.getItemAsync(key)).then(raw=>{
      if (!live) return;
      const item=readPlan(raw,Date.now());
      if (item) timeout=setTimeout(renew,Math.max(1,item.until-Date.now()));
      else if (raw) void queue(async()=>{
        if (raw===await SecureStore.getItemAsync(key)) await SecureStore.deleteItemAsync(key);
      }).catch(()=>undefined);
      set({key,rev,item});
    }).catch(()=>{if(live)warn(W.unavailable);});
    return ()=>{live=false;clearTimeout(timeout);sub.remove();};
  },[key,rev]);
  const ready=!!key && saved?.key===key && saved.rev===rev;
  const text=ready && saved.item && saved.item.until>Date.now()?saved.item.text:null;
  async function change(next:string|null) {
    if (!key || busy || !ready) return;
    lock(true);warn('');
    try {
      await queue(()=>next ? SecureStore.setItemAsync(key,JSON.stringify({text:next,until:Date.now()+lifetime})):
        SecureStore.deleteItemAsync(key));
      renew();
    } catch {warn(W.unavailable);}
    finally {lock(false);}
  }
  return {key,text,ready,busy,error,change};
}

export function KeepPlan({text}:{text:string}) {
  const {key,text:saved,ready,busy,error,change}=usePlan();
  const [prompt,ask]=useState<{key:string;text:string}|null>(null);
  useEffect(()=>ask(null),[key,text]);
  if (!key || (!ready&&!error)) return null;
  return <>
    {!!error && <Note tone="warn">{error}</Note>}
    {saved===text ? <>
      <Note>{W.saved}</Note>
      <Quiet label={W.forget} icon="bin" disabled={busy} onPress={()=>void change(null)}/>
    </> : prompt?.key===key && prompt.text===text && ready ? <>
      <Note>{W.consent}{saved?' '+W.replaceHint:''}</Note>
      <Gold label={W.confirm} busy={busy} onPress={()=>{ask(null);void change(text);}}/>
      <Quiet label={W.cancel} onPress={()=>ask(null)}/>
    </> : ready ? <Quiet label={saved?W.replace:W.keep} icon="book" disabled={busy} onPress={()=>ask({key,text})}/> : null}
  </>;
}

export function ResumePlan({interrupt}:{interrupt:()=>void}) {
  const {text,change,busy,error}=usePlan();
  if (!text) return null;
  return <View>
    <View style={s.row}>
      <Pressable accessibilityRole="button" accessibilityHint={W.resumeHint} style={s.resume} onPress={()=>{
        interrupt();driver.show({kind:'tool',district:'mercado',tool:'ask',with:text});
      }}>
        <Icon name="book" size={19}/><Text style={s.label}>{W.resume}</Text><Icon name="next" size={15}/>
      </Pressable>
      <Pressable accessibilityLabel={W.forget} disabled={busy} accessibilityRole="button"
        onPress={()=>void change(null)} style={s.remove}><Icon name="bin" size={19} tint={ink.soft}/></Pressable>
    </View>
    {!!error && <Note tone="warn">{error}</Note>}
  </View>;
}
const s=StyleSheet.create({
  row:{flexDirection:'row',alignItems:'center',marginHorizontal:16},
  resume:{flex:1,flexDirection:'row',alignItems:'center',minHeight:48,gap:10,paddingLeft:6},
  label:{color:ink.title,fontSize:15,flexShrink:1},
  remove:{minHeight:48,minWidth:48,alignItems:'center',justifyContent:'center'},
});
