import {useCallback,useEffect,useRef,useState} from 'react';
import {type NativeScrollEvent,type NativeSyntheticEvent,Animated,BackHandler,FlatList,Image,Keyboard,Pressable,ScrollView,StyleSheet,Text,TextInput,useWindowDimensions,View} from 'react-native';
import {apiRequest,sessionToken} from '../../../mobile/src/business/api';
import {SERVER_URL} from '../../../mobile/src/core/env';
import type {ShopItem} from '../shop/paging';
import {showcases} from './showcase';
import {localFirst,suggest} from './presenceLogic';
import {appendPage,corrections,feedUrl,photoFor,replaceCompared,toggleCompare,type Shelf} from './showroomLogic';
import {Vitrina,VitrinaHeader} from './Vitrina';
import {useAuth} from '../../../mobile/src/business/auth';
import {useRoxi} from '../../../mobile/src/roxi/voice-context';
import {comparisonBrief,priceGap,publicFacts,type Check} from '../shop/comparison';
import {useAskRoxi} from '../shop/useAskRoxi';
import {marketWords as W} from '../words/market';
import {S} from '../strings';
import {DistrictCinema} from './Mercadito';

type Props={id:number;town?:string;active:boolean;motion:boolean;fromHand:boolean;
  sound:boolean;toggleSound:()=>void;exit:()=>void;enter:(item?:ShopItem,query?:string)=>void;
  redirect:(id:number)=>void};
type Request={page:number};
const empty:Shelf={rows:[],next:null,locked:false};

export function useGallery(key:string,search:string,enabled:boolean,pause=0){
  const [changes,correct]=useState<ReturnType<typeof corrections>>([]);
  const [request,load]=useState<Request|null>({page:1});
  const [shelf,set]=useState<Shelf>(empty);
  const [failure,warn]=useState<number|null>(null);
  const [last,stamp]=useState(search);
  const supported=!!feedUrl(key,'',1);
  if(last!==search){stamp(search);set(empty);correct([]);warn(null);load({page:1});}
  useEffect(()=>{
    if(!request||!enabled)return;
    const path=feedUrl(key,search,request.page);
    if(!path)return;
    let current=true;
    const account=sessionToken();
    const timer=setTimeout(()=>{
      if(!current)return;
      if(account!==sessionToken()){set(empty);warn(1);load(null);return;}
    void apiRequest(path,{timeoutMs:6500}).then(response=>{
      if(!current)return;
      if(account!==sessionToken()){set(empty);warn(1);load(null);return;}
      const next=response.ok?appendPage(shelf.rows,response.body,key,request.page):null;
      if(next){set(next);warn(null);if(request.page===1)correct(corrections(response.body));}else warn(request.page);
      load(null);
    }).catch(()=>{if(current){warn(request.page);load(null);}});
    },request.page===1 && search ? pause : 0);
    return ()=>{current=false;clearTimeout(timer);};
  },[key,request,enabled,search,shelf.rows,pause]);
  return {shelf,changes,supported,loading:supported&&!!request,failure,more:(page:number)=>{warn(null);load({page});}};
}

function Photo({item,big=false}:{item:ShopItem;big?:boolean}){
  const [missing,fail]=useState(false);
  const uri=photoFor(item.image,SERVER_URL);
  if(!uri||missing)return null;
  return <Image source={{uri}} resizeMode={big?'contain':'cover'} onError={()=>fail(true)}
    style={big?s.large:s.photo} accessibilityLabel={item.title}/>;
}

function Summary({item,big=false}:{item:ShopItem;big?:boolean}){
  return <View style={{gap:5,flexShrink:1}}>
    {item.featured===true&&<Text style={s.badge}>{S.shopFeatured}</Text>}
    <Text style={s.name} numberOfLines={big?undefined:2}>{item.title}</Text>
    {!!item.detail&&<Text style={s.gold} numberOfLines={big?undefined:3}>{item.detail}</Text>}
    {!!item.place&&<Text style={s.note} numberOfLines={big?undefined:2}>{item.place}</Text>}
  </View>;
}

export function CompareChoice({item,selected,toggle}:{item:ShopItem;selected:boolean;toggle:()=>void}) {
  return <Pressable accessibilityRole="checkbox" accessibilityState={{checked:selected}}
    accessibilityLabel={W.compare+' '+item.title} onPress={toggle} style={s.check}>
    <View style={[s.box,selected&&s.chosen]}>{selected&&<Text style={s.tick}>✓</Text>}</View>
    <Text style={[s.note,{flexShrink:1}]}>{selected?W.selected:W.compare}</Text>
  </Pressable>;
}

export function CompareTray({amount,clear,compare}:{amount:number;clear:()=>void;compare:()=>void}){
  return <View style={s.tray}>
    <Pressable accessibilityRole="button" onPress={clear} style={s.link}><Text style={s.note}>{W.clear}</Text></Pressable>
    <Pressable accessibilityRole="button" accessibilityState={{disabled:amount!==2}} disabled={amount!==2}
      style={[s.primary,{flex:1},amount!==2&&s.wait]} onPress={()=>{Keyboard.dismiss();compare();}}>
      <Text style={amount===2?s.ink:s.gold} accessibilityLiveRegion="polite">{amount===2?W.both:W.another}</Text>
    </Pressable>
  </View>;
}

// Only an explicit comparison refreshes the two records, never the entire grid.
function useDetails(items:ShopItem[],active:boolean) {
  const [result,set]=useState<{key:string;values:Check[]}|null>(null);
  const [first,second]=items.map(item=>item.id);
  const key=JSON.stringify([first,second]);
  useEffect(()=>{
    set(null);
    if(!active || !first || !second || first===second)return;
    let current=true;
    const account=sessionToken();
    const check=async(id:string):Promise<Check>=>{
      try{
        const response=await apiRequest('/api/mobile/v1/mercadito/'+encodeURIComponent(id),{timeoutMs:6500});
        if(!response.ok)return response.status===404?'gone':'offline';
        return publicFacts(response.body,id);
      }catch{return 'offline';}
    };
    void Promise.all([check(first),check(second)]).then(values=>{
      if(current && sessionToken()===account)set({key,values});
    });
    return ()=>{current=false;};
  },[active,first,second,key]);
  return active && result?.key===key ? result.values : null;
}

function Explain({facts}:{facts:string}) {
  const auth=useAuth();
  const voice=useRoxi();
  const ask=useAskRoxi(facts,W.question);
  if(voice.phase==='unsupported')return null;
  const member=auth.status==='signed_in';
  return <>
    <Pressable accessibilityRole="button" style={s.primary} disabled={voice.phase==='starting'}
      accessibilityState={{busy:voice.phase==='starting'}} onPress={member?ask:()=>void auth.signIn('google')}>
      <Text style={s.ink}>{member?W.ask:W.account}</Text>
    </Pressable>
    {!!voice.note && <Text style={s.note} accessibilityLiveRegion="polite">{voice.note}</Text>}
  </>;
}

type PairProps={items:ShopItem[];close:()=>void;open:(item:ShopItem)=>void;remove:(item:ShopItem)=>void;withRoxi?:boolean;active?:boolean};
export function Compare({items,close,open,remove,withRoxi=false,active=true}:PairProps){
  const details=useDetails(items,active);
  const {width,fontScale}=useWindowDimensions();
  const [a,b]=details??[];
  const ready=a && b && typeof a!=='string' && typeof b!=='string' ? {a,b} : null;
  const gap=ready && priceGap(ready.a.card.detail,ready.b.card.detail);
  const stacked=width<330 || fontScale>1.2;
  const note=!details ? W.checking : !ready ? (details.includes('gone') ? S.shopGone : W.offline)
    : !gap ? W.incomparable : gap.cheaper===null ? W.equal : W.less(gap.cheaper,gap.amount);
  return <View style={s.sheet} accessibilityViewIsModal>
    <View style={s.bar}>
      <Pressable onPress={close} accessibilityRole="button" accessibilityLabel={W.back} style={s.hit}>
        <Text style={s.arrow}>‹</Text>
      </Pressable>
      <Text style={s.heading} accessibilityRole="header">{W.compare}</Text>
      <View style={s.hit}/>
    </View>
    <ScrollView contentContainerStyle={s.compareBody}>
      <Text style={s.gold} accessibilityLiveRegion="polite">{note}</Text>
      {withRoxi && ready && <Explain facts={comparisonBrief(ready.a,ready.b)}/>}
      <View style={{flexDirection:stacked?'column':'row',gap:12}}>
        {items.map((original,index)=>{
          const check=details?.[index];
          const facts=typeof check==='object'?check:null;
          const item=facts?.card??original;
          return <View key={item.id} style={[s.column,stacked && {flex:0}]}>
            {check==='gone'?<Text style={s.note}>{S.shopGone}</Text>:<>
              <Pressable onPress={()=>open(item)} accessibilityRole="button" style={{gap:10}}>
                <Photo item={item} big/>
                <Summary item={item} big/>
              </Pressable>
              {facts && <>
                <Text style={s.gold}>{[facts.category,facts.condition,facts.reserved?S.shopReserved:null].filter(Boolean).join(' · ')}</Text>
                <Text style={s.note} numberOfLines={6}>{facts.description||W.noInfo}</Text>
              </>}
              {!stacked && <View style={{flex:1}}/>}
              <Pressable onPress={()=>open(item)} accessibilityRole="button" style={s.primary}>
                <Text style={s.ink}>{W.see}</Text>
              </Pressable>
            </>}
            <Pressable onPress={()=>{remove(original);close();}} accessibilityRole="button" style={s.link}
              accessibilityLabel={W.change+' '+original.title}><Text style={s.note}>{W.change}</Text></Pressable>
          </View>;
        })}
      </View>
    </ScrollView>
  </View>;
}

// Keep this component mounted under the film, a native listing or a comparison.
// A changed district or profile receives a fresh component from the parent.
export function Showroom({id,town,active,motion,fromHand,sound,toggleSound,exit,enter,redirect}:Props){
  const {title,key}=showcases[id];
  const market=key==='mercado';
  const [query,type]=useState('');
  const [search,find]=useState('');
  const [pair,pick]=useState<ShopItem[]>([]);
  const [layer,overlay]=useState<'compare'|'film'|null>(null);
  const [inView,visible]=useState(true);
  const front=active&&!layer;
  const {shelf,changes,supported,loading,failure,more}=useGallery(key,search,front);
  const chosen=replaceCompared(pair,shelf.rows);
  const hint=suggest(query);
  const suggestion=showcases.findIndex(d=>hint!==key&&d.key===hint);
  const hide=useCallback(()=>overlay(null),[]);
  const alpha=useRef(new Animated.Value(motion?0:1)).current;
  useEffect(()=>{
    if(!motion){alpha.setValue(1);return;}
    const rise=Animated.timing(alpha,{toValue:1,duration:fromHand?290:160,useNativeDriver:true,isInteraction:false});
    rise.start();return ()=>rise.stop();
  },[alpha,fromHand,motion]);
  useEffect(()=>{
    if(!active||layer==='film')return;
    const handle=BackHandler.addEventListener('hardwareBackPress',()=>{
      if(layer)hide();else exit();
      return true;
    });
    return ()=>handle.remove();
  },[active,layer,exit,hide]);
  const submit=()=>{
    Keyboard.dismiss();
    if(!market){if(suggestion>=0)redirect(suggestion);return;}
    const clean=query.trim();
    if(clean!==search) pick([]);
    if(clean===search)more(1);else find(clean);
  };
  const toggle=(item:ShopItem)=>pick(toggleCompare(chosen,item));
  const open=(item:ShopItem)=>{Keyboard.dismiss();enter(item);};
  const matches=localFirst(shelf.rows,town);
  const amount=chosen.length;
  const showCompare=market&&amount>0;
  const next=failure??shelf.next;
  const row=({item}:{item:ShopItem})=>{
    const selected=chosen.some(x=>x.id===item.id);
    return <View style={s.row}>
      <Pressable accessibilityRole="button" onPress={()=>open(item)} style={s.details}>
        <Photo item={item}/><View style={{flex:1}}><Summary item={item}/></View><Text style={s.arrow}>›</Text>
      </Pressable>
      {market&&(selected||amount<2)&&<CompareChoice selected={selected} item={item} toggle={()=>toggle(item)}/>}
    </View>;
  };
  const header=<View>
    <Vitrina id={id} active={front&&inView} motion={motion} fromHand={fromHand}
      redirect={redirect} enter={()=>enter(undefined,market?search:'')} film={()=>{Keyboard.dismiss();overlay('film');}}/>
    <View style={s.inputRow}>
      <TextInput value={query} maxLength={80} autoCorrect={false} returnKeyType="search" onSubmitEditing={submit}
        onChangeText={v=>{type(v);if(!v.trim()){pick([]);find('');}}} style={s.input} placeholderTextColor="#AAB5BF"
        placeholder={market?'Buscar un producto o distrito':'¿Qué necesitás?'} accessibilityLabel="Buscar con Roxi"/>
      {!!query&&<Pressable onPress={()=>{type('');find('');pick([]);}} accessibilityRole="button" accessibilityLabel="Borrar búsqueda" style={s.hit}>
        <Text style={s.gold}>×</Text>
      </Pressable>}
      {(market||suggestion>=0)&&<Pressable onPress={submit} accessibilityRole="button" accessibilityLabel="Buscar" style={s.hit}>
        <View style={s.lens}><View style={s.stem}/></View>
      </Pressable>}
    </View>
    {suggestion>=0&&<Pressable accessibilityRole="button" style={s.link} onPress={()=>redirect(suggestion)}>
      <Text style={s.gold}>Ir a {showcases[suggestion].title}  ›</Text>
    </Pressable>}
    {!market&&query.trim().length>0&&suggestion<0&&<Text style={s.note}>Probá con «trabajo», «una casa» o «electricista».</Text>}
    {supported&&<View style={s.section}>
      <Text style={s.heading}>{search?'Resultados para «'+search+'»':'Publicaciones recientes'}</Text>
      {changes.map(({from,to})=><Text key={from} style={s.note}>{W.correction(from,to)}</Text>)}
      {!!town&&matches.length>0&&<Text style={s.note}>Primero se muestran las coincidencias con {town}.</Text>}
    </View>}
  </View>;
  const footer=!supported?null:loading?<Text style={s.note} accessibilityLiveRegion="polite">Buscando en {title}…</Text>:
    shelf.locked?<Text style={s.note}>Iniciá sesión para ver las publicaciones de Comunidad.</Text>:
    next!==null?<Pressable accessibilityRole="button" style={s.link} onPress={()=>more(next)}>
      <Text style={s.gold}>{failure?'No se pudo cargar. Reintentar  ›':'Ver más publicaciones  ›'}</Text>
    </Pressable>:matches.length===0?<Text style={s.note}>{search?'No hubo coincidencias. Probá con otra palabra.':'Todavía no hay publicaciones para mostrar.'}</Text>:null;
  return <View style={[s.sheet,{backgroundColor:'transparent'}]} accessibilityViewIsModal>
    <Animated.View pointerEvents={layer?'none':'auto'} importantForAccessibility={layer?'no-hide-descendants':'auto'}
      style={{flex:1,opacity:alpha,backgroundColor:'#000'}}>
      <VitrinaHeader id={id} exit={exit} fromHand={fromHand}/>
      <FlatList data={matches} keyExtractor={item=>item.id} renderItem={row} ListHeaderComponent={header}
        ListFooterComponent={footer} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
        onScroll={(e:NativeSyntheticEvent<NativeScrollEvent>)=>visible(e.nativeEvent.contentOffset.y<330)} scrollEventThrottle={100}
        initialNumToRender={5} maxToRenderPerBatch={8} windowSize={5}
        showsVerticalScrollIndicator={false} contentContainerStyle={s.body}/>
      {showCompare&&<CompareTray amount={amount} clear={()=>pick([])} compare={()=>overlay('compare')}/>}
    </Animated.View>
    {layer==='compare'&&<Compare active={active} items={chosen} close={hide} open={open} remove={toggle}/>}
    {layer==='film'&&<View style={s.sheet} accessibilityViewIsModal>
      <DistrictCinema id={id} autoStart={motion} browsing={!active} sound={sound} toggleSound={toggleSound}
        browse={()=>enter(undefined,search)} close={hide}/>
      <Pressable accessibilityRole="button" style={[s.primary,{marginHorizontal:18,marginBottom:10}]}
        onPress={()=>enter(undefined,search)}><Text style={s.ink}>Abrir {title}</Text></Pressable>
    </View>}
  </View>;
}
const s=StyleSheet.create({
  sheet:{position:'absolute',left:0,top:0,right:0,bottom:0,zIndex:32,backgroundColor:'#000'},
  body:{paddingHorizontal:17,paddingBottom:56},
  section:{gap:6,marginTop:24,marginBottom:14},
  heading:{fontSize:21,fontFamily:'serif',color:'#F6E2BC',flexShrink:1},
  note:{fontSize:14,color:'#B6C1CC',lineHeight:20},
  name:{fontSize:16,lineHeight:21,color:'#F1F2F4',fontWeight:'500'},
  gold:{fontSize:15,color:'#F4D49C',lineHeight:21},
  badge:{fontSize:13,color:'#FFD78F',fontWeight:'600'},
  arrow:{fontSize:27,color:'#F4D49C'},
  row:{borderTopWidth:StyleSheet.hairlineWidth,borderColor:'#2A3037',paddingVertical:10},
  details:{flexDirection:'row',gap:13,alignItems:'center',minHeight:65},
  photo:{width:86,height:86,borderRadius:12,backgroundColor:'#0C1218'},
  large:{width:'100%',aspectRatio:1,borderRadius:12,backgroundColor:'#090D13'},
  inputRow:{flexDirection:'row',alignItems:'center',backgroundColor:'#0C1016',borderRadius:26,
    borderWidth:1,borderColor:'#2F3842',paddingLeft:17,paddingRight:4,marginTop:12,minHeight:51},
  input:{flex:1,minHeight:48,padding:0,color:'#F3F3F3',fontSize:15},
  hit:{width:48,minHeight:48,alignItems:'center',justifyContent:'center'},
  lens:{width:15,height:15,borderColor:'#E4C99C',borderRadius:9,borderWidth:1.7,marginTop:-3},
  stem:{position:'absolute',width:7,height:2,backgroundColor:'#E4C99C',right:-6,bottom:-3,transform:[{rotate:'45deg'}]},
  link:{minHeight:48,justifyContent:'center',alignItems:'center',paddingHorizontal:8},
  check:{minHeight:48,flexDirection:'row',gap:9,alignItems:'center',alignSelf:'flex-start'},
  box:{width:18,height:18,borderWidth:1,borderColor:'#78848D',borderRadius:5,alignItems:'center',justifyContent:'center'},
  chosen:{backgroundColor:'#F5D69B',borderColor:'#F5D69B'},tick:{fontSize:13,color:'#150D04',lineHeight:15},
  bar:{flexDirection:'row',minHeight:55,justifyContent:'space-between',alignItems:'center'},
  primary:{minHeight:48,borderRadius:26,backgroundColor:'#F3D399',alignItems:'center',justifyContent:'center',paddingHorizontal:8},
  wait:{backgroundColor:'#1C1915'},ink:{fontSize:15,fontWeight:'600',color:'#140E08',textAlign:'center'},
  tray:{padding:12,gap:12,alignItems:'center',flexDirection:'row',borderTopWidth:1,borderColor:'#383128',backgroundColor:'#0A0D10'},
  compareBody:{paddingHorizontal:16,paddingTop:12,paddingBottom:42,gap:17},
  column:{flex:1,gap:10,paddingTop:14,borderTopColor:'#615035',borderTopWidth:1}
});
