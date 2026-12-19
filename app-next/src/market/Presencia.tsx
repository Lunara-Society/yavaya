import {requireNativeView,requireOptionalNativeModule} from 'expo';
import {useEffect,useRef,useState} from 'react';
import {BackHandler,Platform,Pressable,StyleSheet,Text,Vibration,View,type ViewProps} from 'react-native';
import {AlmaSearch,useAlma} from './AlmaSearch';
import {marketId,showcases} from './showcase';
import {Atlas,type usePlace} from './Atlas';
import {Studio} from './Studio';
import {Showroom} from './Showroom';
import type {ShopItem} from '../shop/paging';

type Signal={name:string;key:string};
type NativeProps=ViewProps&{stateJson:string;onSignal:(event:{nativeEvent:Signal})=>void};
const Native=Platform.OS==='android'&&requireOptionalNativeModule('Presencia')
  ? requireNativeView<NativeProps>('Presencia'):null;
export const presenceAvailable=!!Native;
type Props={active:boolean;sound:boolean;lite:boolean;selected:number|null;
  profile:ReturnType<typeof usePlace>;mute:(v:boolean)=>void;exit:()=>void;
  choose:(id:number)=>void;enter:(id:number,item?:ShopItem,query?:string)=>void};
type Layer='atlas'|'studio'|'show'|'find'|null;

export function Presencia({active,sound,mute,selected,profile,lite,exit,choose,enter}:Props){
  const [layer,overlay]=useState<Layer>(null);
  const [ready,loaded]=useState(false);
  const [failed,fail]=useState(false);
  const [showId,pick]=useState(selected??0);
  const decided=useRef(false);
  const [focus,targetFocus]=useState(0);
  const [compare,comparison]=useState(false);
  const memory=useAlma(profile.account,ready&&active&&!failed);
  const inspect=layer==='find';
  const shown=active&&(!layer||(inspect&&!compare))&&!failed;
  const hide=()=>overlay(null);
  useEffect(()=>{
    if(!shown||ready)return;
    const timeout=setTimeout(()=>fail(true),8500);
    return ()=>clearTimeout(timeout);
  },[shown,ready]);
  useEffect(()=>{
    const handler=BackHandler.addEventListener('hardwareBackPress',()=>{
      if(layer==='show'||layer==='find'||!active)return false;
      if(layer)hide();else exit();
      return true;
    });
    return ()=>handler.remove();
  },[layer,exit,active]);
  function signal({name,key}:Signal){
    if(name==='ready'){loaded(true);return;}
    if(name==='failed'){fail(true);return;}
    if(!shown||decided.current||inspect)return;
    if(name==='find'){targetFocus(0);comparison(false);overlay('find');return;}
    const target=showcases.findIndex(item=>item.key===key);
    if(name==='exit'){decided.current=true;exit();return;}
    if(name==='audio')mute(key==='on');
    if(name==='hit'&&sound)Vibration.vibrate(10);
    if(name==='atlas'||name==='studio')overlay(name);
    if((name==='choose'||name==='show')&&target>=0){
      pick(target);choose(target);if(name==='show')overlay('show');
    }
  }
  const nativeState=JSON.stringify({active:shown,sound,lite,inspect,focus,saved:!!memory.watch,news:memory.count??0,key:showcases[selected??0]?.key,
    first:profile.first.slice(0,32),place:profile.place?.label.slice(0,52),skip:false});
  return <View style={s.root} accessibilityViewIsModal>
    {!failed&&Native&&<Native style={[StyleSheet.absoluteFill,layer&&layer!=='show'&&!inspect&&s.hidden]}
      pointerEvents={layer?'none':'auto'} importantForAccessibility={layer?'no-hide-descendants':'auto'}
      stateJson={nativeState} onSignal={({nativeEvent})=>signal(nativeEvent)}/>}
    {(!ready||failed)&&!layer&&<View style={s.load}>
      <Text style={s.word}>YAVAYA</Text>
      <Text style={s.body} accessibilityLiveRegion="polite">{failed?'No se pudo iniciar la escena en vivo.':'Preparando a Roxi…'}</Text>
      {failed&&<Pressable style={s.primary} accessibilityRole="button" onPress={()=>overlay('studio')}><Text style={s.ink}>Ver Vínculo</Text></Pressable>}
      <Pressable style={s.button} accessibilityRole="button" onPress={exit}><Text style={s.gold}>Ir a distritos  ›</Text></Pressable>
    </View>}
    {inspect&&<AlmaSearch memory={memory} active={active} exit={hide} focus={targetFocus}
      comparison={comparison} open={item=>enter(marketId,item)}/>}
    {layer==='studio'&&<Studio selected={selected} active={active} sound={sound} toggle={()=>mute(!sound)} reduced={false} exit={hide}/>}
    {layer==='atlas'&&<Atlas key={profile.account} profile={profile} motion={active&&!lite} exit={hide}/>}
    {layer==='show'&&<Showroom key={showId+'-'+profile.account} id={showId} town={profile.place?.label} active={active}
      enter={(item,query)=>enter(showId,item,query)} exit={hide} fromHand motion={!lite} sound={sound} toggleSound={()=>mute(!sound)}
      redirect={id=>{choose(id);pick(id);}}/>}
  </View>;
}
const s=StyleSheet.create({
 root:{position:"absolute",left:0,top:0,right:0,bottom:0,zIndex:25,backgroundColor:'#000'},
 hidden:{opacity:0},load:{position:"absolute",left:0,top:0,right:0,bottom:0,alignItems:'center',justifyContent:'center',backgroundColor:'#000',gap:16},
 word:{color:'#F2CE8D',fontFamily:'serif',fontSize:28,letterSpacing:5},
 body:{color:'#C8D0D5',fontSize:15,textAlign:'center',paddingHorizontal:20},
 button:{minHeight:48,justifyContent:'center',paddingHorizontal:12},
 primary:{minHeight:48,borderRadius:25,paddingHorizontal:20,justifyContent:'center',backgroundColor:'#F2D199'},
 ink:{fontSize:16,color:'#140B00'},gold:{fontSize:16,color:'#F2CE8D'}
});
