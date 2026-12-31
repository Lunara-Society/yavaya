import {edition, updateStep} from './updateFacts';
import {useEffect, useRef, useState} from 'react';
import Constants from 'expo-constants';
import {Linking, Pressable, ScrollView, StyleSheet, Switch, Text, View} from 'react-native';
import * as Updates from 'expo-updates';
import * as SecureStore from 'expo-secure-store';
import {renderPolicy,slowFrames} from './aurora';
import {S} from '../strings';
import {mobileMotor,readVibration,vibrationKey} from './openingHaptics';
import {Climate,type useWeather} from './Weather';

const modes=['auto','full','direct'] as const;
type Mode=typeof modes[number];
const setting='nexus.render.v1';
const railSetting='nexus.rail.vibration.v1';

export function useQuality(reduced:boolean,monitor:boolean,view='home'){
  const [mode,select]=useState<Mode>('auto');
  const [loaded,ready]=useState(false);
  const [tactile,setTactile]=useState<boolean|null>(null);
  const [slow,lower]=useState(false);
  const [warning,warn]=useState(false);
  const changed=useRef(false);
  const queue=useRef(Promise.resolve());
  useEffect(()=>{
    let valid=true;
    if(mobileMotor) void SecureStore.getItemAsync(railSetting).then(value=>{
      if(valid)setTactile(saved=>saved??(value!=='off'));
    }).catch(()=>undefined);
    const fallback=setTimeout(()=>{if(valid) ready(true);},1600);
    void SecureStore.getItemAsync(setting).then(value=>{
      if(valid&&!changed.current&&(value==='full'||value==='direct'))select(value);
    }).catch(()=>undefined).finally(()=>{clearTimeout(fallback);if(valid)ready(true);});
    return ()=>{valid=false;clearTimeout(fallback);};
  },[]);
  function vibrate(next:boolean) {
    setTactile(next);
    queue.current=queue.current.then(()=>SecureStore.setItemAsync(railSetting,next?'on':'off')).catch(()=>warn(true));
  }
  function change(next:Mode){
    changed.current=true;
    select(next);lower(false);warn(false);
    queue.current=queue.current.then(()=>SecureStore.setItemAsync(setting,next)).catch(()=>warn(true));
  }
  useEffect(()=>{
    if(!monitor||slow||reduced||mode!=='auto')return;
    // Two short windows, including the heavier portion after the entrance.
    let frame=0,start=0,count=0,pass=0;
    let again:ReturnType<typeof setTimeout>|undefined;
    const rates:number[]=[];
    function watch(now:number){
      if(!start)start=now;
      count++;
      const elapsed=now-start;
      if(elapsed>=1450){
        rates.push(1000*count/elapsed);
        start=now;count=0;
        if(slowFrames(rates)){lower(true);return;}
        if(rates.length===3){
          if(pass++===0)again=setTimeout(()=>{rates.length=0;start=0;frame=requestAnimationFrame(watch);},5400);
          return;
        }
      }
      frame=requestAnimationFrame(watch);
    }
    const timer=setTimeout(()=>{frame=requestAnimationFrame(watch);},1900);
    return ()=>{clearTimeout(timer);clearTimeout(again);cancelAnimationFrame(frame);};
  },[monitor,slow,mode,reduced,view]);
  return {mode,change,tactile:tactile===true,vibrate,loaded,slow,warning,...renderPolicy(mode,reduced,slow)};
}

const copy={
  auto:['Automático','Reduce los efectos si el teléfono pierde fluidez.'],
  full:['Nexus','Movimiento completo, luz y miniaturas animadas.'],
  direct:['Directo','Accesos rápidos, sin animaciones ni reproducción automática.'],
};
function UpdatesPanel(){
  const {isUpdatePending,isUpdateAvailable,isChecking,isDownloading}=Updates.useUpdates();
  const [task,set]=useState<'check'|'download'|'reload'|null>(null);
  const [note,report]=useState('');
  const [found,find]=useState(false);
  const [fetched,ready]=useState(false);
  const busy=task!==null||isChecking||isDownloading;
  const pending=isUpdatePending||fetched;
  const available=isUpdateAvailable||found;
  const enabled=Updates.isEnabled;
  const play=process.env.EXPO_PUBLIC_STORE==='google';
  const version=play ? Constants.platform?.android?.versionCode : undefined;
  const openStore=async()=>{
    try{await Linking.openURL('https://play.google.com/store/apps/details?id=yavaya.lat');}
    catch{report('Abrí Google Play y buscá Yavaya con tu cuenta de prueba.');}
  };
  const lock=useRef(false);
  const act=async()=>{
    if(!enabled||busy||lock.current)return;
    lock.current=true;report('');
    try{
      if(pending){set('reload');await Updates.reloadAsync();return;}
      if(available){
        set('download');
        const next=await Updates.fetchUpdateAsync();
        ready(next.isNew || next.isRollBackToEmbedded);
        if(!next.isNew && !next.isRollBackToEmbedded){find(false);report('No hay otra versión para descargar.');}
        return;
      }
      set('check');
      const result=await Updates.checkForUpdateAsync();
      find(result.isAvailable || result.isRollBackToEmbedded);
      if(!result.isAvailable && !result.isRollBackToEmbedded)report('Ya tenés la última versión compatible.');
    }catch{
      report(play ? 'No pudimos buscar o aplicar la actualización. Podés revisar Google Play.' : 'No se pudo completar la actualización. Podés seguir usando esta versión.');
    }finally{lock.current=false;set(null);}
  };
  const status=!enabled?'Actualizaciones desactivadas en esta instalación.':
    task==='reload'?'Reiniciando…':isDownloading||task==='download'?'Descargando…':
    isChecking||task==='check'?'Buscando…':note||(pending?'Descarga completa. Guardá lo que estás escribiendo antes de reiniciar.':
      available?'Hay una actualización disponible.':'Al iniciar, Yavaya busca novedades en segundo plano.');
  return <View style={s.section}>
    <Text style={s.heading}>Actualizaciones</Text>
    <Text selectable style={s.version}>{edition('Nexus 8.4 · Trabajo',Updates.channel,Updates.updateId,Updates.isEmbeddedLaunch,version)}</Text>
    <Text style={s.body} accessibilityLiveRegion="polite">{status}</Text>
    {enabled&&<Pressable accessibilityRole="button" accessibilityState={{disabled:busy}} disabled={busy}
      onPress={()=>void act()} style={[s.download,busy&&{opacity:.55}]}>
      <Text style={s.action}>{updateStep(pending,available)}</Text>
    </Pressable>}
    {play && !pending && <Pressable accessibilityRole="link" onPress={()=>void openStore()} disabled={busy}
      style={[s.download,busy&&{opacity:.55}]}>
      <Text style={s.action}>Ver en Google Play</Text>
    </Pressable>}
  </View>;
}
function OpeningSwitch() {
  const [enabled,setEnabled] = useState<boolean|null>(null);
  const [busy,setBusy] = useState(false);
  const [failed,setFailed] = useState(false);
  useEffect(()=>{
    let alive=true;
    void readVibration().then(value=>{if(alive)setEnabled(value);})
      .catch(()=>{if(alive){setEnabled(false);setFailed(true);}});
    return ()=>{alive=false;};
  },[]);
  async function save(next:boolean) {
    if(busy || enabled===null)return;
    setBusy(true);
    try {
      await SecureStore.setItemAsync(vibrationKey,next?'on':'off');
      setEnabled(next);setFailed(false);
    } catch {setFailed(true);}
    finally {setBusy(false);}
  }
  return <View style={s.row}>
    <View style={{flex:1}}>
      <Text style={s.name}>Vibración de la intro</Text>
      <Text style={s.body}>Sentí un toque suave cuando Roxi toca la cámara.</Text>
      {failed && <Text style={s.body} accessibilityLiveRegion="polite">No se pudo acceder al ajuste. Volvé a intentarlo.</Text>}
    </View>
    <Switch accessibilityLabel="Vibración de la intro" value={enabled===true} disabled={enabled===null||busy}
      trackColor={{false:'#45413B',true:'#966D29'}} thumbColor={enabled?'#FFE2A8':'#DBD8D3'}
      onValueChange={next=>void save(next)} />
  </View>;
}

export function Options({quality,reduced,exit,weather}:{weather:ReturnType<typeof useWeather>;quality:ReturnType<typeof useQuality>;reduced:boolean;exit:()=>void}){
  return <View style={s.root} accessibilityViewIsModal>
    <View style={s.head}>
      <Text accessibilityRole="header" style={s.title}>Ajustes</Text>
      <Pressable style={s.close} accessibilityRole="button" accessibilityLabel={S.backToDistricts} onPress={exit}>
        <Text style={s.icon}>{S.close}</Text>
      </Pressable>
    </View>
    <ScrollView contentContainerStyle={s.page}>
      <Text style={s.heading}>Experiencia</Text>
      {modes.map(m=>{
        const active=quality.mode===m;
        return <Pressable key={m} style={s.row} accessibilityRole="radio" accessibilityState={{checked:active}}
          onPress={()=>quality.change(m)}>
          <View style={{flex:1}}><Text style={[s.name,active&&s.lit]}>{copy[m][0]}</Text>
            <Text style={s.body}>{copy[m][1]}</Text></View>
          <View style={[s.radio,active&&s.chosen]}>{active&&<View style={s.point}/>}</View>
        </Pressable>;
      })}
      {mobileMotor && <OpeningSwitch/>}
      {mobileMotor && <View style={s.row}>
        <View style={{flex:1}}>
          <Text style={s.name}>Vibración al cambiar de distrito</Text>
          <Text style={s.body}>Sentí un toque suave al deslizar hasta otro distrito.</Text>
        </View>
        <Switch accessibilityLabel="Vibración al cambiar de distrito" value={quality.tactile}
          trackColor={{false:'#45413B',true:'#966D29'}} thumbColor={quality.tactile?'#FFE2A8':'#DBD8D3'}
          onValueChange={quality.vibrate} />
      </View>}
      {reduced&&<Text style={s.body}>Tu teléfono tiene activada la reducción de movimiento.</Text>}
      {quality.slow&&<Text style={s.body}>Se redujeron los efectos para esta visita.</Text>}
      {quality.warning&&<Text style={s.body}>El cambio funciona ahora, pero no se pudo guardar.</Text>}
      <Text style={s.help}>{S.idleHelp}</Text>
      <Text style={s.help}>En Distritos, abrí Escenas para probar el doble toque. Cuando Roxi pregunte si seguís ahí, tocá dos veces en el mismo lugar, a tu izquierda o a tu derecha.</Text>
      <Text style={s.help}>En Distritos, elegí Moto 360°, Granada 360° o Managua 360°. También podés decirle a Roxi «Mostrame la moto en 3D» o «Quiero ver casas en Granada». Las miniaturas son ilustrativas. Los anuncios usan las fotos de quienes publican.</Text>
      <UpdatesPanel/>
      <Climate weather={weather}/>
      <Text style={s.help}>En Automático o Nexus, abrí Distritos para ver Obsidiana o El Guardián, o para entrar a Alma. Tocá la luz y mové el dedo. Para buscar, tocá la pregunta o el micrófono. Tocá la miniatura para abrir el distrito. Para ver la película, elegí Cine en el menú. Para explorar productos, abrí Vitrina desde Distritos.</Text>
    </ScrollView>
  </View>;
}
const s=StyleSheet.create({
 root:{position:'absolute',left:0,right:0,top:0,bottom:0,zIndex:23,backgroundColor:'#050608'},
 head:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingLeft:22,paddingRight:8,minHeight:58},
 close:{width:48,height:48,alignItems:'center',justifyContent:'center'},
 title:{fontFamily:'serif',fontSize:27,letterSpacing:1.4,color:'#F1D09B'},
 icon:{color:'#ECD2A2',fontSize:19},
 page:{paddingHorizontal:22,paddingTop:15,paddingBottom:44},
 heading:{color:'#EAD7AF',fontSize:17,fontWeight:'600',letterSpacing:.5,marginBottom:9},
 row:{flexDirection:'row',gap:15,minHeight:70,alignItems:'center',borderBottomWidth:StyleSheet.hairlineWidth,borderColor:'#39342C',paddingVertical:15},
 name:{fontSize:17,color:'#EDEBE8',fontWeight:'500',marginBottom:4},
 lit:{color:'#FFDC9F'},
 body:{fontSize:14,lineHeight:21,color:'#B3B5BA'},
 radio:{width:22,height:22,borderRadius:12,borderWidth:1,borderColor:'#625E55',justifyContent:'center',alignItems:'center'},
 chosen:{borderColor:'#E8C784'},point:{width:12,height:12,borderRadius:7,backgroundColor:'#E8C784'},
 section:{marginTop:26},version:{fontSize:15,color:'#F2E7D4',marginBottom:8},
 download:{alignSelf:'stretch',marginTop:14,borderRadius:24,borderWidth:1,borderColor:'#84683D',backgroundColor:'#17120B',minHeight:48,justifyContent:'center',paddingHorizontal:14},
 action:{fontSize:15,fontWeight:'600',color:'#E8CA90',textAlign:'center'},
 help:{marginTop:26,color:'#9DA2A9',fontSize:14,lineHeight:21},
});
