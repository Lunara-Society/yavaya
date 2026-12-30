import { useState } from 'react';
import { View } from 'react-native';
import { Choice, Field, Gold, Heading, Note, Quiet, Switch, Waiting } from '../hub/kit';
import { PlaceField, type Town } from '../hub/PlaceField';
import { ask, useServer } from '../hub/server';
import { openPage } from '../links/page';
import { readLocal } from '../local/store';
import { board, work as w } from '../words/workBoard';
import { fromCv, type CvDraft } from './boardFacts';

type Model = { headline:string; about:string; skills:string; fields:string[]; experienceYears:number|null; town:Town|null; whatsapp:string; openToWork:boolean; portfolioLinks:string[] };
type Data = { fields:{value:string;label:string}[]; maxFields:number; profile:Model|null };
const empty: Model = {headline:'',about:'',skills:'',fields:[],experienceYears:null,town:null,whatsapp:'',openToWork:false,portfolioLinks:[]};

export function Profile({finish}:{finish:()=>void}) {
  const {data,loading,message,reload} = useServer<Data>('/work/profile');
  if (loading) return <Waiting/>;
  if (!data?.fields) return <><Note>{message || board.failed}</Note><Quiet label={board.retry} onPress={reload}/><Quiet label={board.profile} onPress={() => void openPage('/work/profile')}/></>;
  return <Editor source={data} finish={finish}/>;
}

function Editor({source,finish}:{source:Data;finish:()=>void}) {
  const [model,set] = useState(source.profile || empty);
  const [pending,wait] = useState(false);
  const [message,say] = useState('');
  const [cv] = useState(() => readLocal<CvDraft|null>('hoja-de-vida', null));
  function fill() {
    if (!cv) return;
    const values = fromCv(cv);
    set({...model,headline:model.headline || values.headline,whatsapp:model.whatsapp || values.whatsapp,
      about:model.about || values.about,skills:model.skills || values.skills});
    say(w.cvHelp);
  }
  const send = async () => {
    if (!model.town) return say(w.cityRequired);
    if (model.fields.length < 1 || model.fields.length > source.maxFields || model.headline.trim().length < 5 || model.about.trim().length < 30 || !model.whatsapp.trim()) return say(w.profileError);
    wait(true);
    const {town,...rest} = model;
    const result = await ask('/work/profile',{ ...rest,locationId:town.id });
    wait(false);
    if (!result.ok) return say(result.message);
    finish();
  };
  return <View style={{gap:12}}>
    <Heading>{w.profile}</Heading>
    <Note>{w.privacy}</Note>
    {cv && <Quiet label={w.useCv} onPress={fill}/>}
    <Quiet label={w.file} onPress={() => void openPage('/work/profile')}/>
    <Field label={w.wish} value={model.headline} maxLength={100} onChangeText={headline=>set({...model,headline})}/>
    <Choice many label={w.maxFields+source.maxFields} options={source.fields} value={model.fields} onChange={fields=>{
      if(fields.length>source.maxFields) return say(w.maxFields+source.maxFields);
      set({...model,fields});
    }}/>
    <Field label={w.about} value={model.about} hint={model.about.length+'/2000 · mín. 30'} multiline maxLength={2000} onChangeText={about=>set({...model,about})}/>
    <Field label={w.skills} value={model.skills} maxLength={500} multiline onChangeText={skills=>set({...model,skills})}/>
    <Field label={w.years} value={model.experienceYears?.toString() || ''} keyboardType="number-pad" maxLength={2}
      onChangeText={text=>{ if (/^\d*$/.test(text)) set({...model,experienceYears:text ? Number(text) : null}); }}/>
    <PlaceField label={w.city} town={model.town} onChange={town=>set({...model,town})}/>
    <Field label={w.whatsapp} keyboardType="phone-pad" value={model.whatsapp} maxLength={24} onChangeText={whatsapp=>set({...model,whatsapp})}/>
    {[0,1,2].map(n=><Field key={n} label={w.link+' '+(n+1)} value={model.portfolioLinks[n] || ''} placeholder="https://" autoCapitalize="none" maxLength={300}
      onChangeText={url=>set({...model,portfolioLinks:[0,1,2].map(i=>i===n?url:model.portfolioLinks[i] || '')})}/>)}
    <Switch label={w.available} value={model.openToWork} onChange={openToWork=>set({...model,openToWork})}/>
    {!!message && <Note>{message}</Note>}
    <Gold label={w.saveProfile} busy={pending} onPress={()=>void send()}/>
  </View>;
}
