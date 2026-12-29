import {useEffect,useRef,useState} from 'react';
import {BackHandler,Image,Keyboard,Pressable,ScrollView,StyleSheet,Text,TextInput,useWindowDimensions,View} from 'react-native';
import * as SecureStore from 'expo-secure-store';
import {requireOptionalNativeModule} from 'expo';
import {apiRequest,sessionToken} from '../../../mobile/src/business/api';
import {SERVER_URL} from '../../../mobile/src/core/env';
import type {ShopItem} from '../shop/paging';
import {appendPage,feedUrl,photoFor,toggleCompare} from './showroomLogic';
import {previousPrice,savedSearch,fresh,filterListings,interpret,readWatch,summary,watchKey,type Watch} from './alma';
import {S} from '../strings';
import {Compare} from './Showroom';

const speech=requireOptionalNativeModule<{dictate:()=>Promise<string>}>('Presencia');
type Result={items:ShopItem[];next:number|null};
export async function readResults(query:string,page:number,account:string|null|undefined,keep:()=>boolean){
  const intent=interpret(query);
  if(!intent)throw Error('query');
  let next:number|null=page;
  const items:ShopItem[]=[];
  const seen=new Set<string>();
  // Bound automatic reads. Continue only when the user explicitly requests another batch.
  for(let i=0;i<3&&next!==null;i++){
    const url=feedUrl('mercado',intent.term,next);
    if(!url||!keep()||account!==sessionToken())throw Error('inactive');
    const res=await apiRequest(url,{timeoutMs:6500});
    if(!keep()||account!==sessionToken())throw Error('inactive');
    const batch:ReturnType<typeof appendPage>=res.ok?appendPage([],res.body,'mercado',next):null;
    if(!batch)throw Error('response');
    for(const item of filterListings(batch.rows,intent)){
      if(!seen.has(item.id)){seen.add(item.id);items.push(item);}
    }
    next=batch.next;
    if(items.length>=2)break;
  }
  return {items,next};
}
export function useAlma(account:string,enabled:boolean){
  const key=watchKey(account);
  const [watch,set]=useState<Watch|null>(null);
  const [count,report]=useState<number|null>(null);
  const [note,say]=useState('');
  const [saving,busy]=useState(false);
  const lock=useRef(false);
  useEffect(()=>{
    if(!key)return;
    let current=true;
    void SecureStore.getItemAsync(key).then(value=>{if(current&&!lock.current)set(readWatch(value));})
      .catch(()=>{if(current)say('No se pudo leer la búsqueda guardada.');});
    return ()=>{current=false;};
  },[key]);
  useEffect(()=>{
    report(null);
    if(!watch||!enabled)return;
    let live=true;
    void readResults(watch.query,1,sessionToken(),()=>live).then(result=>{
      if(live)report(fresh(result.items,watch.since,Date.now()).length);
    }).catch(()=>{});
    return ()=>{live=false;};
  },[watch,enabled]);
  async function save(query:string|null,home=false,items:ShopItem[]=[]){
    if(!key||lock.current)return;
    busy(true);lock.current=true;
    try{
      const record:Watch|null=query?savedSearch(query,watch?.query===query?watch.since:Date.now(),home,items):null;
      if(record)await SecureStore.setItemAsync(key,JSON.stringify(record));
      else await SecureStore.deleteItemAsync(key);
      set(record);say(record?'Guardada en este teléfono.':'Búsqueda borrada del teléfono.');
    }catch{say('No se pudo cambiar la búsqueda guardada.');}
    finally{busy(false);lock.current=false;}
  }
  return {watch,save,note,count,saving,canSave:!!key};
}
type Props={memory:ReturnType<typeof useAlma>;active:boolean;exit:()=>void;
  open:(item:ShopItem)=>void;focus:(n:number)=>void;comparison:(v:boolean)=>void};
export function AlmaSearch({memory,active,exit,open,focus,comparison}:Props){
  const {width,height,fontScale}=useWindowDimensions();
  const [draft,edit]=useState('');
  const [query,commit]=useState('');
  const [state,issue]=useState('');
  const [pair,select]=useState<ShopItem[]>([]);
  const [compare,view]=useState(false);
  const [data,update]=useState<Result>({items:[],next:null});
  const [index,move]=useState(0);
  const [listening,mic]=useState(false);
  const [loading,wait]=useState(false);
  const [retry,problem]=useState<number|null>(null);
  const ticket=useRef(0);
  const mounted=useRef(true);
  const running=useRef(active);
  useEffect(()=>{mounted.current=true;return ()=>{mounted.current=false;ticket.current++;};},[]);
  useEffect(()=>{running.current=active;},[active]);
  const flip=(v:boolean)=>{view(v);comparison(v);};
  useEffect(()=>{
    if(!active)return;
    const sub=BackHandler.addEventListener('hardwareBackPress',()=>{
      if(compare)flip(false);else exit();return true;
    });
    return ()=>sub.remove();
  },[active,compare,exit,comparison]);
  const at=(n:number)=>{move(n);focus(n);};
  const request=async(input:string,page=1)=>{
    const clean=input.trim().slice(0,80);
    if(!interpret(clean)){issue('Probá con «moto en Managua hasta 1500 dólares» o solo el producto.');return;}
    Keyboard.dismiss();edit(clean);commit(clean);issue('');wait(true);problem(null);
    const id=++ticket.current;
    if(page===1){select([]);update({items:[],next:null});at(0);}
    const keep=()=>id===ticket.current&&running.current;
    try{
      const result=await readResults(clean,page,sessionToken(),keep);
      if(!keep())throw Error('inactive');
      const previous=page===1?[]:data.items;
      const added=result.items.filter(x=>!previous.some(p=>p.id===x.id));
      update({items:[...previous,...added],next:result.next});
      if(added.length)at(previous.length);
      else issue(previous.length?'No hay más coincidencias en estas páginas.':'Sin coincidencias en las páginas revisadas.');
    }catch{
      if(ticket.current===id){issue('La búsqueda se interrumpió.');problem(page);}
    }finally{if(ticket.current===id)wait(false);}
  };
  async function dictate(){
    if(listening||loading)return;
    Keyboard.dismiss();issue('');mic(true);
    try{
      if(!speech?.dictate)throw Error('unavailable');
      const value=await speech.dictate();
      if(mounted.current&&value)edit(value.slice(0,80));
    }catch{if(mounted.current)issue('Voz no disponible. Escribí lo que buscás.');}
    finally{if(mounted.current)mic(false);}
  }
  const item=data.items[index];
  const uri=photoFor(item?.image,SERVER_URL);
  const selected=pair.some(x=>x.id===item?.id);
  const intent=interpret(query);
  const remembered=memory.watch?.query===query;
  const before=remembered&&item?previousPrice(memory.watch,item):null;
  const small=height<630||fontScale>1.25;
  const action=(title:string,fn:()=>void,primary=false,blocked=false)=>
    <Pressable accessibilityRole="button" onPress={fn} disabled={blocked} style={[s.action,primary&&s.gold,blocked&&{opacity:.48}]}>
      <Text style={primary?s.ink:s.text}>{title}</Text>
    </Pressable>;
  return <View style={s.container} accessibilityViewIsModal>
    <View style={s.line}>
      {action('‹  Roxi',exit)}
      <Text style={s.title}>Mercadito</Text>
      {action(listening?'…':'Dictar',()=>void dictate(),false,listening||loading)}
    </View>
    <View style={s.search}>
      <TextInput accessibilityLabel="Buscar en Mercadito" placeholder="¿Qué buscás?" placeholderTextColor="#BFBDCA"
        value={draft} onChangeText={edit} maxLength={80} returnKeyType="search" onSubmitEditing={()=>void request(draft)}
        style={s.input}/>
      {action('Buscar',()=>void request(draft),true,listening||!draft.trim())}
    </View>
    <ScrollView style={{flex:1}} keyboardShouldPersistTaps="handled" contentContainerStyle={s.body}>
      {!query&&<View style={[s.help,{marginTop:small?6:height*.32}]}>
        <Text style={s.title}>¿Qué te gustaría encontrar?</Text>
        <Text style={s.note}>Probá «moto en Managua por menos de 1500 dólares». Dictar abre el reconocimiento de voz de Android. Revisá el texto y tocá Buscar.</Text>
        {memory.watch&&<>
          <Text style={s.text}>Tu búsqueda guardada</Text>
          <Text style={s.note}>{memory.watch.query}</Text>
          {!!memory.count&&<Text style={s.text}>{memory.count} {memory.count===1?'anuncio nuevo encontrado':'anuncios nuevos encontrados'}</Text>}
          <View style={s.line}>
            {action('Retomar',()=>void request(memory.watch!.query),true,listening)}
            {action('Borrar',()=>void memory.save(null),false,memory.saving)}
          </View>
        </>}
      </View>}
      {!!intent&&<Text style={s.meta}>{summary(intent)}</Text>}
      {!!item&&<View style={[s.card,{width:small?'100%':'52%',marginTop:small?0:Math.max(5,height*.1)}]}>
        <Pressable onPress={()=>open(item)} accessibilityRole="button" accessibilityLabel={'Ver anuncio '+item.title}>
          {uri&&<Image key={item.id} source={{uri}} resizeMode="contain" accessibilityLabel={item.title}
            style={{width:'100%',height:Math.min(width*.39,height*.195),borderRadius:11,backgroundColor:'#07090F'}}/>}
          {item.featured===true&&<Text style={s.meta}>{S.shopFeatured}</Text>}
          <Text style={s.name} numberOfLines={3}>{item.title}</Text>
          <Text style={s.price}>{item.detail}</Text>
          {before&&<Text style={s.meta}>Bajó de {before} desde tu aviso</Text>}
          {!!item.place&&<Text style={s.note}>{item.place}</Text>}
        </Pressable>
        <View style={s.line}>{action('‹',()=>at(index-1),false,index===0)}
          <Text style={s.note}>{index+1} / {data.items.length}</Text>
          {action('›',()=>at(index+1),false,index===data.items.length-1)}</View>
        {action('Ver anuncio',()=>open(item),true)}
        {(selected||pair.length<2)&&action(selected?'✓ Quitar':'Comparar',()=>select(toggleCompare(pair,item)))}
      </View>}
      {(!!state||loading)&&<Text accessibilityLiveRegion="polite" style={s.meta}>{loading?'Buscando en Mercadito…':state}</Text>}
      {!loading&&(retry!==null||data.next!==null)&&action(retry?'Reintentar':'Ver más resultados',()=>void request(query,retry??data.next!))}
      {pair.length===2&&action('Comparar los dos',()=>flip(true),true)}
      {!!intent&&<View style={s.help}>
        <Text style={s.note}>Solo anuncios de las páginas revisadas.{intent.limit!==null?' Uso precios publicados con moneda explícita, sin conversión.':''}</Text>
        {memory.canSave?<>
          {remembered?<>
            <Text style={s.text}>Guardada en este teléfono</Text>
            <Text style={s.note}>Con el aviso de inicio guardo hasta 10 precios en este teléfono para mostrarte si bajan. Al quitar el aviso se borran los precios.</Text>
            {action(memory.watch?.home?'Quitar aviso de inicio':'Mostrar al volver al inicio',()=>void memory.save(query,!memory.watch?.home,data.items),false,memory.saving||(!memory.watch?.home&&(loading||!!retry)))}
            {action('Borrar búsqueda',()=>void memory.save(null),false,memory.saving)}
          </>:<>
            <Text style={s.note}>Si la guardás, Roxi buscará novedades al abrir Alma en este teléfono.{memory.watch?' Reemplaza tu búsqueda anterior.':''}</Text>
            {action(memory.watch?'Reemplazar búsqueda':'Guardar búsqueda',()=>void memory.save(query),false,memory.saving||loading||!!retry)}
          </>}
        </>:<Text style={s.note}>Iniciá sesión para guardar una búsqueda.</Text>}
      </View>}
      {!!memory.note&&<Text accessibilityLiveRegion="polite" style={s.meta}>{memory.note}</Text>}
    </ScrollView>
    {compare&&<Compare active={active} items={pair} remove={x=>select(toggleCompare(pair,x))} open={open} close={()=>flip(false)}/>}
  </View>;
}
const s=StyleSheet.create({
  container:{position:'absolute',left:0,right:0,top:0,bottom:0,zIndex:36,paddingHorizontal:12,backgroundColor:'#0001'},
  body:{alignItems:'flex-end',paddingBottom:22,gap:8},
  search:{flexDirection:'row',alignItems:'center',backgroundColor:'#11151df5',borderRadius:30,borderWidth:1,borderColor:'#46413a',padding:3,marginBottom:8},
  input:{flex:1,color:'#fff',fontSize:16,minHeight:45,paddingHorizontal:12},
  title:{color:'#ffe2aa',fontFamily:'serif',fontSize:20,flexShrink:1,textAlign:'center'},
  line:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',minHeight:50},
  action:{alignItems:'center',justifyContent:'center',minHeight:45,minWidth:42,paddingHorizontal:8,borderRadius:28,backgroundColor:'#080a0ed9'},
  text:{color:'#f9dca3',fontSize:15,textAlign:'center'},
  ink:{color:'#211501',fontWeight:'600',fontSize:15,textAlign:'center'},
  gold:{backgroundColor:'#f6d49a',paddingHorizontal:14},
  card:{padding:10,backgroundColor:'#0c1119f5',borderWidth:1,borderColor:'#9d8459',borderRadius:21,gap:4},
  name:{fontSize:17,color:'#f3eee6',fontWeight:'500',marginVertical:6},
  price:{fontSize:18,color:'#f4d091',marginBottom:4},
  meta:{color:'#ffdfaf',fontSize:14,textAlign:'center',padding:7,alignSelf:'center',borderRadius:12,backgroundColor:'#090b10ef'},
  note:{fontSize:14,lineHeight:20,color:'#c2cbd3'},
  help:{width:'100%',padding:14,borderRadius:19,gap:8,backgroundColor:'#0b0f16f7',borderWidth:1,borderColor:'#343337'},
});
