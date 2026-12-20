import {useEffect,useRef,useState} from 'react';
import {Platform,Pressable,StyleSheet,Text,View} from 'react-native';
import * as SecureStore from 'expo-secure-store';
import {observation,weatherStation} from './roomLogic';
import type {Place} from './geography';

type Sample=NonNullable<ReturnType<typeof observation>>;
const cache=new Map<string,{until:number;reading:Sample|null}>();
const air='https://tgftp.nws.noaa.gov/data/observations/metar/stations/';
export function useWeather(account:string,place:string|undefined,live:boolean){
  const pref=account&&place?'nexus.rain.1.'+account+'_'+place:'';
  const [allowed,allow]=useState('');
  const [waiting,wait]=useState('');
  const [warn,warning]=useState('');
  const [status,report]=useState<{key:string;sample:Sample|null}|null>(null);
  const token=useRef(0);
  const ok=!!pref&&allowed===pref;
  const [station,bind]=useState<{key:string;value:ReturnType<typeof weatherStation>}|null>(null);
  useEffect(()=>{
    const id=++token.current;
    allow('');wait('');warning('');report(null);
    if(!pref||Platform.OS!=='android'){bind(null);return;}
    const target=weatherStation((require('./places.json') as Place[]).find(p=>p[0]===place));
    bind({key:pref,value:target});
    if(target)void SecureStore.getItemAsync(pref).then(v=>{
      if(v==='on'&&token.current===id)allow(pref);
    }).catch(()=>undefined);
    return ()=>{token.current++;};
  },[place,pref]);
  const source=station?.key===pref?station.value:null;
  const code=source?.id;
  useEffect(()=>{
    if(!ok||!live||!code)return;
    let current=true;
    let timer:ReturnType<typeof setTimeout>;
    let controller:AbortController|undefined;
    const update=async()=>{
      const known=cache.get(code);
      let sample=known?.reading??null;
      let until=known?.until??0;
      if(until<=Date.now()){
        const request=new AbortController();
        controller=request;
        const timeout=setTimeout(()=>request.abort(),4900);
        try{
          // No session headers, member details, search terms, place names or coordinates.
          const response=await fetch(air+code+'.TXT',{credentials:'omit',signal:request.signal});
          sample=response.ok?observation(await response.text(),code,Date.now()):null;
        }catch{sample=null;}
        finally{clearTimeout(timeout);}
        if(!current)return;
        until=Date.now()+20*60000+Math.random()*120000;
        cache.set(code,{until,reading:sample});
      }
      if(!current)return;
      if(sample&&Date.now()-sample.at>=5400000)sample=null;
      report({key:pref,sample});
      timer=setTimeout(()=>void update(),Math.max(1000,Math.min(until,sample?sample.at+5400000:Infinity)-Date.now()+100));
    };
    void update();
    return ()=>{current=false;clearTimeout(timer);controller?.abort();};
  },[pref,ok,live,code]);
  const toggle=async()=>{
    if(!source||!pref||waiting)return;
    const id=++token.current;
    wait(pref);warning('');
    try{
      if(ok)await SecureStore.deleteItemAsync(pref);
      else await SecureStore.setItemAsync(pref,'on');
      if(token.current===id){allow(ok?'':pref);report(null);}
    }catch{if(token.current===id)warning(pref);}
    finally{if(token.current===id)wait('');}
  };
  const sample=ok&&status?.key===pref&&status.sample&&Date.now()-status.sample.at<5400000?status.sample:null;
  return {ok,waiting:!!waiting,warning:!!warn,source,sample,rain:!!sample?.rain,toggle,hasPlace:!!place};
}
export function Climate({weather:w}:{weather:ReturnType<typeof useWeather>}){
  const {ok,source,sample}=w;
  return <View style={{marginTop:26,gap:8}}>
    <Text style={s.heading}>Clima de Atlas</Text>
    {source?<><Text style={s.body}>Si lo activás para este lugar, la sala reflejará la lluvia y las tormentas de la estación {source.id} a unos {source.km} km del centro. Puede variar en tu zona.</Text>
      <Text style={s.body}>NOAA recibe el código de estación y tu IP. No usamos GPS. Podés desactivarlo aquí.</Text>
      <Pressable accessibilityRole="switch" accessibilityLabel="Lluvia de la zona" accessibilityState={{checked:ok,disabled:w.waiting}}
        disabled={w.waiting} style={s.bar} onPress={()=>void w.toggle()}>
        <Text style={s.name}>Lluvia de la zona</Text><Text style={s.value}>{ok?'Activada':'Desactivada'}</Text>
      </Pressable>
      {ok&&<Text style={s.body}>{sample?(sample.storm?'Tormenta':sample.rain?'Lluvia':'Sin lluvia')+' · '+new Date(sample.at).toLocaleTimeString('es-NI',{hour:'2-digit',minute:'2-digit'}):'Sin observación reciente. La sala sigue la hora local.'}</Text>}
      {w.warning&&<Text style={s.body}>No se pudo guardar el cambio.</Text>}</>:
      <Text style={s.body}>{w.hasPlace?'No hay una estación compatible a menos de 50 km.':'Elegí un lugar en Atlas para ver si hay una estación cercana.'} La luz sigue la hora del teléfono.</Text>}
  </View>;
}
const s=StyleSheet.create({heading:{color:'#EAD7AF',fontSize:17,fontWeight:'600'},body:{color:'#B3B5BA',fontSize:14,lineHeight:21},
  name:{color:'#ECE8DB',fontSize:16,flexShrink:1},value:{color:'#F8CF87',fontSize:15},bar:{minHeight:48,alignItems:'center',flexDirection:'row',justifyContent:'space-between',gap:10}});
