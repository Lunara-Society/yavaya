import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {Animated,BackHandler,Image,Pressable,ScrollView,StyleSheet,Text,View,useWindowDimensions} from 'react-native';
import {useEventListener} from 'expo';
import {useVideoPlayer,VideoView} from 'expo-video';
import {useAudioPlayer} from 'expo-audio';
import * as SecureStore from 'expo-secure-store';
import * as WebBrowser from 'expo-web-browser';
import {apiRequest,sessionToken} from '../../../mobile/src/business/api';
import {SERVER_URL} from '../../../mobile/src/core/env';
import type {ShopItem} from '../shop/paging';
import {WorldModel} from './World';
import {Delivery} from './Visitor';
import {S} from '../strings';
import {Compare} from './Showroom';
import {photoFor,toggleCompare} from './showroomLogic';
import {watchKey,fresh,previousPrice,type Watch} from './alma';
import {readResults} from './AlmaSearch';
import {invitation,listingCard,granadaCode,managuaCode,type Exhibit} from './roomLogic';

const trace:number[][]=require('./lift.json');
const take=require('../../assets/districts/umbral/entrega.mp4');
const halo=require('../../assets/districts/umbral/cast.png');
type Model='moto'|'granada'|'managua';
type Offer=(request:Exhibit)=>void;
export function Invitation({account,offer,visible}:{account:string;offer:Offer;visible:boolean}){
  const [watch,set]=useState<Watch|null>(null);
  const dismissed=useRef(0);
  useEffect(()=>{
    const key=watchKey(account);
    set(null);
    if(!visible||!key)return;
    let here=true;
    void SecureStore.getItemAsync(key).then(raw=>{
      const next=invitation(account,raw);
      if(here&&next&&next.since!==dismissed.current)set(next);
    }).catch(()=>undefined);
    return ()=>{here=false;};
  },[account,visible]);
  if(!watch||!visible)return null;
  return <View style={s.invite}>
    <Pressable accessibilityRole="button" style={[s.link,{flex:1}]} onPress={()=>offer({...watch,kind:'saved'})}>
      <Text numberOfLines={1} style={s.gold}>¿Seguimos con «{watch.query}»?</Text>
    </Pressable>
    <Pressable accessibilityRole="button" accessibilityLabel="Ocultar sugerencia" style={s.link}
      onPress={()=>{dismissed.current=watch.since;set(null);}}><Text style={s.label}>×</Text></Pressable>
  </View>;
}

// The palm markers are projected by the rendering camera. The clock comes
// from the decoder so the object also stops if a frame is delayed.
function trajectory(frame:Animated.Value,w:number,h:number,size:number){
  const width=Math.min(w*.78,h*9/16);
  const height=width*16/9,left=w*.93-width,top=(h-height)/2;
  const keys=Array.from({length:39},(_,i)=>i*3);
  const curve=(out:number[],input=keys)=>frame.interpolate({inputRange:input,outputRange:out,extrapolate:'clamp'});
  const tiny=width*.285;
  const path=keys.map(n=>{
    const [x,y]=trace[n]!;
    const t=Math.max(0,Math.min(1,(n-68)/43));
    const p=t*t*(3-2*t);
    const q=Math.max(0,Math.min(1,(n-12)/15));
    const palmX=left+x!*width/720;
    return {dx:(1-p)*((1-q)*w*.14+q*palmX-w/2),
      dy:(1-p)*(top+y!*width/720-h/2-tiny*.39-(1-q)*h*.09),
      scale:tiny/size*(.55+.45*q)*(1-p)+p};
  });
  return {plate:{width,height,left,top,opacity:curve([1,1,0],[0,78,109])},
    object:{opacity:curve([0,0,1],[0,11,25]),transform:[{translateX:curve(path.map(k=>k.dx))},
      {translateY:curve(path.map(k=>k.dy))},{scale:curve(path.map(k=>k.scale))}]}};
}

function Introduction({kind,sound,finish}:{kind:Model;sound:boolean;finish:()=>void}){
  const source=kind==='managua'?require('../../assets/districts/vida/capital.mp4'):kind==='moto'?require('../../assets/districts/eco/motor.mp4'):require('../../assets/districts/eco/nicaragua.mp4');
  const player=useVideoPlayer(source,p=>{p.muted=true;p.audioMixingMode='mixWithOthers';p.loop=false;});
  useEventListener(player,'playToEnd',finish);
  useEventListener(player,'statusChange',({status})=>{if(status==='error')finish();});
  useEffect(()=>{
    if(player.status==='error'){finish();return;}
    const guard=setTimeout(finish,6100);
    player.play();
    return ()=>{clearTimeout(guard);player.muted=true;player.pause();};
  },[player,finish]);
  useEffect(()=>{player.muted=!sound;},[player,sound]);
  return <VideoView player={player} nativeControls={false} surfaceType="textureView" contentFit="contain" style={StyleSheet.absoluteFill}/>;
}

function Transfer({frame,sound,finish}:{frame:Animated.Value;sound:boolean;finish:()=>void}){
  const player=useVideoPlayer(take,p=>{p.loop=false;p.muted=true;p.timeUpdateEventInterval=1/30;});
  const hit=useAudioPlayer(require('../../assets/districts/umbral/pulso.m4a'));
  const passed=useRef(false);
  useEventListener(player,'timeUpdate',({currentTime})=>{
    const n=currentTime*30;
    frame.setValue(n);
    if(n>=26&&!passed.current){
      passed.current=true;
      if(sound&&n<35){hit.volume=.53;hit.play();}
    }
    if(n>=112)finish();
  });
  useEventListener(player,'playToEnd',finish);
  useEventListener(player,'statusChange',({status})=>{if(status==='error')finish();});
  useEffect(()=>{
    const timeout=setTimeout(finish,5400);
    player.play();
    return ()=>{clearTimeout(timeout);player.pause();hit.pause();};
  },[player,finish,hit]);
  useEffect(()=>{if(!sound)hit.pause();},[sound,hit]);
  return <VideoView player={player} nativeControls={false} surfaceType="textureView" contentFit="contain" style={StyleSheet.absoluteFill}/>;
}

type DisplayItem=ShopItem&{photos?:string[]};
type Props={account:string;request:Exhibit;active:boolean;motion:boolean;sound:boolean;toggleSound:()=>void;
  exit:()=>void;visit:(item?:ShopItem,query?:string)=>void};
async function collect(req:Exhibit,account:string,keep:()=>boolean):Promise<DisplayItem[]>{
  const token=sessionToken();
  if(req.kind==='listing'){
    const r=await apiRequest('/api/mobile/v1/mercadito/'+req.id,{timeoutMs:6500});
    if(!r.ok||sessionToken()!==token)throw Error('listing');
    const card=listingCard(r.body,req.id);
    return card?[card]:[];
  }
  if(req.kind==='saved'){
    const key=watchKey(account);
    const record=key?invitation(account,await SecureStore.getItemAsync(key)):null;
    if(!keep()||sessionToken()!==token||!record||record.query!==req.query||record.since!==req.since||
      JSON.stringify(record.prices)!==JSON.stringify(req.prices))throw Error('changed');
  }
  const query=req.kind==='saved'?req.query:req.kind==='granada'?'casa en Granada':req.kind==='managua'?'casa en Managua':'moto';
  const {items}=await readResults(query,1,token,keep);
  if(req.kind!=='saved')return items;
  const recent=new Set(fresh(items,req.since,Date.now()).map(x=>x.id));
  const rank=(item:ShopItem)=>previousPrice(req,item)?2:Number(recent.has(item.id));
  return items.sort((a,b)=>rank(b)-rank(a));
}
export function Exhibition({account,request:r,active,motion,sound,toggleSound,exit,visit}:Props){
  const {width:win,height:screen}=useWindowDimensions();
  const [box,measure]=useState({w:0,h:0});
  const {w,h}=box;
  const size=Math.max(1,Math.min(w*.97,h,490));
  const model=r.kind==='moto'||r.kind==='granada'||r.kind==='managua'?r.kind:undefined;
  const frame=useRef(new Animated.Value(0)).current;
  const [done,stop]=useState(!motion);
  const finish=useCallback(()=>stop(true),[]);
  const [result,set]=useState<DisplayItem[]|null>(null);
  const [failed,fail]=useState(false);
  const [attempt,retry]=useState(0);
  useEffect(()=>{
    if(!active||!motion)finish();
  },[active,motion,finish]);
  useEffect(()=>{
    if(!active||result||failed)return;
    let current=true;
    void collect(r,account,()=>current).then(rows=>{if(current)set(rows);}).catch(()=>{if(current)fail(true);});
    return ()=>{current=false;};
  },[r,account,active,result,failed,attempt]);
  const hero=model?null:result?.[0];
  const photos=useMemo(()=>[...new Set((hero?.photos??[hero?.image]).map(source=>photoFor(source,SERVER_URL))
    .filter((url):url is string=>!!url))].slice(0,8),[hero]);
  const [angle,turn]=useState(0);
  const uri=photos[angle];
  const before=hero&&r.kind==='saved'?previousPrice(r,hero):null;
  const [loaded,ready]=useState(false);
  const [missing,unavailable]=useState(false);
  const run=!!(active&&motion&&!done&&w&&h&&(model||uri&&loaded&&!missing));
  const path=useMemo(()=>trajectory(frame,w,h,size),[frame,w,h,size]);
  const other=model?result:result?.slice(1);
  const isCity=model==='granada'||model==='managua';
  const name=model==='managua'?'Managua':isCity?'Granada':model?'Motocicletas':r.kind==='saved'?r.query:'Mercadito';
  const small=screen<650||win<345;
  const recent=r.kind==='saved'&&result?fresh(result,r.since,Date.now()).length:0;
  const delivered=useRef(false);
  const [browserError,report]=useState(false);
  const [choose,select]=useState(false);
  const [pair,pick]=useState<ShopItem[]>([]);
  const [compare,show]=useState(false);
  useEffect(()=>{
    if(!active||!choose)return;
    const sub=BackHandler.addEventListener('hardwareBackPress',()=>{
      if(compare){show(false);pick(prev=>prev.slice(0,1));}
      else{pick([]);select(false);}
      return true;
    });
    return ()=>sub.remove();
  },[choose,compare,active]);
  const cards=choose?result:other;
  const browse=()=>{
    finish();
    if(isCity){
      report(false);
      void WebBrowser.openBrowserAsync(SERVER_URL+'/hogar?place='+(model==='managua'?managuaCode:granadaCode)+'&q=casa').catch(()=>report(true));
    }else if(model)visit(undefined,'moto');
    else if(hero)visit(hero);
    else exit();
  };
  return <View style={s.page} accessibilityViewIsModal>
    <View style={s.nav}>
      <Pressable style={s.link} accessibilityRole="button" onPress={exit}><Text style={s.gold}>‹  Volver</Text></Pressable>
      <Text style={s.brand} numberOfLines={1}>YAVAYA</Text>
      <Pressable style={s.link} accessibilityRole="switch" accessibilityLabel="Sonido" accessibilityState={{checked:sound}}
        onPress={toggleSound}><Text style={sound?s.gold:s.label}>{sound?'Sonido':'Silencio'}</Text></Pressable>
    </View>
    <Text style={[s.title,{fontSize:small?22:28}]} numberOfLines={1}>{name}</Text>
    <Text style={s.note} numberOfLines={2}>{isCity?'Nicaragua  ·  Maqueta artística sin direcciones privadas':model?'Modelo ilustrativo  ·  360°':
      before?'Bajó de '+before+' a '+hero?.detail:recent?recent===1?'Un anuncio nuevo desde que guardaste':recent+' anuncios nuevos desde que guardaste':r.kind==='saved'?'Tu búsqueda guardada':'Anuncio de Mirador'}</Text>
    <View style={s.stage} onLayout={e=>measure({w:e.nativeEvent.layout.width,h:e.nativeEvent.layout.height})}>
      {run&&!model&&<Animated.View pointerEvents="none" style={{position:'absolute',left:w*.018,
        width:Math.min(w*.37,h*.47),height:Math.min(w*.37,h*.47),top:h*.18,
        borderColor:'#C7A675',backgroundColor:'#0D151E',borderRadius:12,borderWidth:1,
        opacity:frame.interpolate({inputRange:[0,7,27,46],outputRange:[0,1,.8,0],extrapolate:'clamp'}),
        transform:[{perspective:640},{rotateY:'12deg'}]}}>
        {!!uri&&<Image source={{uri}} resizeMode="contain" fadeDuration={0} style={{width:'100%',height:'100%',opacity:.62}}/>}
      </Animated.View>}
      {run&&!model&&<Animated.View pointerEvents="none" style={[s.plate,path.plate]}>
        <Transfer sound={sound} frame={frame} finish={finish}/>
      </Animated.View>}
      {!!w&&!!h&&(!!model||!!hero)&&<Animated.View style={[s.center,{width:size,height:size},run?(model?{opacity:0}:path.object):null]}>
        <Image pointerEvents="none" source={halo} fadeDuration={0} resizeMode="stretch" style={{position:'absolute',width:size,height:size*.32,bottom:size*.02}}/>
        {model?<WorldModel name={model} size={size} interactive={!run} live={false} fallback={<Text style={s.note}>Modelo no disponible</Text>}/>:
          uri&&!missing?<Image key={uri} accessibilityLabel={hero?.title} source={{uri}} onLoad={()=>ready(true)} onError={()=>unavailable(true)} resizeMode="contain" style={{width:size*.92,height:size*.92,borderRadius:18}}/>:
          <Text style={s.note}>Sin foto disponible</Text>}
      </Animated.View>}
      {run&&model&&<View pointerEvents="none" style={{position:'absolute',width:size,height:size}}>
        <Introduction kind={model} sound={sound} finish={finish}/>
      </View>}
      {!run&&photos.length>1&&<View style={s.angles}>
        <Pressable style={s.link} accessibilityRole="button" accessibilityLabel="Foto anterior" onPress={()=>{
          finish();unavailable(false);turn((angle+photos.length-1)%photos.length);
        }}><Text style={s.gold}>‹</Text></Pressable>
        <Text style={s.label} accessibilityLiveRegion="polite">Foto {angle+1} / {photos.length}</Text>
        <Pressable style={s.link} accessibilityRole="button" accessibilityLabel="Siguiente foto" onPress={()=>{
          finish();unavailable(false);turn((angle+1)%photos.length);
        }}><Text style={s.gold}>›</Text></Pressable>
      </View>}
      {(!!recent||!!before)&&!!w&&!!h&&motion&&active&&!delivered.current&&<Delivery width={w} height={h} sound={sound}/>}
      {run&&<Pressable style={StyleSheet.absoluteFill} accessibilityRole="button" accessibilityLabel="Omitir presentación" onPress={finish}/>}
    </View>
    {run?<Pressable style={s.link} accessibilityRole="button" onPress={finish}>
      <Text style={s.gold}>{model?'Ver modelo ahora':'Ver foto ahora'}  ›</Text></Pressable>:
      model?<Text style={[s.note,{paddingVertical:12}]}>Deslizá sobre la miniatura para girarla</Text>:
      hero?<Pressable style={s.link} accessibilityRole="link" onPress={browse}><Text style={s.gold} numberOfLines={1}>{hero.featured===true ? S.shopFeatured+' · ' : ''}{hero.title}  ·  {hero.detail}</Text></Pressable>:null}
    {!run&&!!result&&result.length>=2&&<View style={{flexDirection:'row',alignItems:'center'}}>
      <Pressable style={s.link} accessibilityRole="button" onPress={()=>{pick([]);delivered.current=true;select(!choose);}}>
        <Text style={s.gold}>{choose?'Cancelar':'Comparar anuncios'}</Text>
      </Pressable>
      {choose&&<Text style={s.note}>Elegí dos  ·  {pair.length}/2</Text>}
    </View>}
    {!!cards?.length&&<ScrollView style={{flexGrow:0,maxHeight:82}} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.strip}>
      {cards.slice(0,12).map(item=>{
        const checked=pair.some(v=>v.id===item.id);
        const pic=photoFor(item.image,SERVER_URL);
        const was=r.kind==='saved'?previousPrice(r,item):null;
        return <Pressable key={item.id} accessibilityRole={choose?'checkbox':'link'} accessibilityState={choose?{checked}:{}}
          style={[s.card,checked&&{borderColor:'#F9CB79'}]} onPress={()=>{
            if(!choose){finish();visit(item);return;}
            const next=toggleCompare(pair,item);pick(next);
            if(next.length===2)show(true);
          }}>
          {!!pic&&<Image source={{uri:pic}} style={s.photo}/>}
          <View style={{flex:1,gap:2}}><Text style={s.label} numberOfLines={1}>{checked?'✓  ':''}{item.featured===true ? S.shopFeatured+' · ' : ''}{item.title}</Text>
            <Text style={s.gold} numberOfLines={1}>{item.detail}</Text>
            {was?<Text style={{color:'#E9C689',fontSize:12}}>Antes {was}</Text>:!!item.place&&<Text style={{color:'#C0BEBA',fontSize:12}} numberOfLines={1}>{item.place}</Text>}
          </View></Pressable>;
      })}
    </ScrollView>}
    {failed?<Pressable accessibilityRole="button" style={s.link} onPress={()=>{fail(false);retry(a=>a+1);}}>
      <Text style={s.gold}>No se pudo consultar. Reintentar</Text></Pressable>:
      !result||!result.length?<Text style={[s.note,{paddingVertical:12}]} accessibilityLiveRegion="polite">
        {!result?'Buscando anuncios…':r.kind==='listing'?'Anuncio no disponible':'Sin coincidencias en esta selección'}</Text>:null}
    {browserError&&<Text style={s.note}>No se pudo abrir Hogar.</Text>}
    <Pressable accessibilityRole="button" style={({pressed})=>[s.cta,pressed&&{opacity:.72}]} onPress={browse}>
      <Text style={s.button} numberOfLines={1} adjustsFontSizeToFit>{isCity?'Ver casas en '+name:model?'Buscar motos en Mercadito':hero?'Ver anuncio':'Volver'}  ›</Text>
    </Pressable>
    {compare&&pair.length===2&&<Compare active={active} items={pair} close={()=>{show(false);pick(prev=>prev.length===2?prev.slice(0,1):prev);}}
      open={item=>{show(false);pick([]);select(false);visit(item);}}
      remove={item=>{pick(pair.filter(v=>v.id!==item.id));}}/>}
  </View>;
}
const s=StyleSheet.create({
  page:{position:'absolute',top:0,bottom:0,left:0,right:0,zIndex:34,backgroundColor:'#000',paddingBottom:12,alignItems:'center'},
  nav:{flexDirection:'row',width:'100%',alignItems:'center',justifyContent:'space-between',paddingHorizontal:5,minHeight:54},
  link:{minHeight:44,minWidth:44,alignItems:'center',justifyContent:'center',paddingHorizontal:13},
  brand:{fontFamily:'serif',color:'#F3D49C',fontSize:18,letterSpacing:2,flexShrink:1},
  title:{fontFamily:'serif',color:'#FFF4DE',paddingHorizontal:18,marginTop:4},
  note:{color:'#BAB9B5',fontSize:13,lineHeight:19,textAlign:'center',marginTop:3,paddingHorizontal:14},
  stage:{flex:1,width:'100%',alignItems:'center',justifyContent:'center',overflow:'hidden'},
  angles:{position:'absolute',bottom:4,alignSelf:'center',borderRadius:23,borderWidth:1,borderColor:'#664D2D',
    backgroundColor:'rgba(9,9,12,.92)',alignItems:'center',flexDirection:'row'},
  plate:{position:'absolute',backgroundColor:'#000'},center:{alignItems:'center',justifyContent:'center'},
  strip:{paddingHorizontal:16,gap:10,paddingBottom:6},
  card:{width:208,padding:8,gap:10,flexDirection:'row',alignItems:'center',borderRadius:16,borderWidth:1,borderColor:'#34302B',backgroundColor:'#141310'},
  photo:{width:51,height:51,borderRadius:10},label:{color:'#E8E5DD',fontSize:15},gold:{color:'#F3D195',fontSize:15,fontWeight:'500'},
  cta:{alignItems:'center',justifyContent:'center',width:'91%',maxWidth:460,minHeight:52,borderRadius:26,paddingHorizontal:12,backgroundColor:'#E9C689',marginTop:10},
  button:{fontSize:16,color:'#1E1509',fontWeight:'700'},
  invite:{marginHorizontal:15,borderWidth:1,borderColor:'#473821',backgroundColor:'#18140F',borderRadius:23,flexDirection:'row',alignItems:'center'},
});
