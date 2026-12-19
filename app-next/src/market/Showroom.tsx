import {useEffect,useState} from 'react';
import {Image,Pressable,ScrollView,StyleSheet,Text,TextInput,View} from 'react-native';
import {apiRequest,sessionToken} from '../../../mobile/src/business/api';
import {SERVER_URL} from '../../../mobile/src/core/env';
import {readPage,type ShopItem} from '../shop/paging';
import {Miniature} from './Light';
import {showcases} from './showcase';
import {galleryPath,localFirst,suggest,validItem} from './presenceLogic';

type Props={id:number;town?:string;active:boolean;exit:()=>void;enter:()=>void;film:()=>void;
  showItem:(item:ShopItem)=>void;redirect:(id:number)=>void};
function Product({item,open}:{item:ShopItem;open:()=>void}){
  const [error,fail]=useState(false);
  const src=typeof item.image==='string'&&
    (item.image.startsWith(SERVER_URL+'/media/')||item.image.startsWith('https://yavaya.lat/media/'))?item.image:null;
  return <Pressable accessibilityRole="button" onPress={open} style={s.card}>
    {!!src&&!error&&<Image source={{uri:src}} resizeMode="cover" style={s.photo} onError={()=>fail(true)}/>}
    <View style={{flex:1,gap:3}}>
      {item.featured===true&&<Text style={s.tag}>DESTACADO</Text>}
      <Text style={s.text} numberOfLines={2}>{item.title}</Text>
      {!!item.detail&&<Text style={s.gold} numberOfLines={2}>{item.detail}</Text>}
      {!!item.place&&<Text style={s.body} numberOfLines={1}>{item.place}</Text>}
    </View>
    <Text style={s.arrow}>›</Text>
  </Pressable>;
}

export function Showroom({id,town,active,exit,enter,film,showItem,redirect}:Props){
  const {title,key}=showcases[id];
  const [query,set]=useState('');
  const [search,find]=useState('');
  const [retry,again]=useState(0);
  const [items,list]=useState<ShopItem[]|null>(null);
  const [unavailable,warn]=useState(false);
  const path=galleryPath(key,search);
  const hint=suggest(query);
  const suggestion=showcases.findIndex(row=>hint!==key&&row.key===hint);
  useEffect(()=>{
    if(!path||!active)return;
    let cancelled=false;
    const account=sessionToken();
    list(null);warn(false);
    void apiRequest(path,{timeoutMs:5200}).then(response=>{
      if(cancelled||account!==sessionToken())return;
      if(!response.ok){warn(true);return;}
      const seen=new Set<string>();
      list(readPage(response.body).items.filter(row=>{
        if(!validItem(row,key)||seen.has(row.id))return false;
        seen.add(row.id);return true;
      }));
    }).catch(()=>{if(!cancelled)warn(true);});
    return ()=>{cancelled=true};
  },[path,active,retry]);
  const run=()=>{if(suggestion!==-1)redirect(suggestion);else if(key==='mercado')find(query);};
  return <View style={s.sheet} accessibilityViewIsModal>
    <View style={s.heading}>
      <Pressable accessibilityLabel="Volver a Presencia" accessibilityRole="button" onPress={exit} style={s.close}><Text style={s.arrow}>‹</Text></Pressable>
      <Text accessibilityRole="header" style={s.title} numberOfLines={1} adjustsFontSizeToFit>{title}</Text>
      <View style={s.close}/>
    </View>
    <ScrollView contentContainerStyle={s.scroller} keyboardShouldPersistTaps="handled">
      <View style={s.hero}><Miniature id={id} size={165} interactive palm/></View>
      <View style={s.actions}>
        <Pressable accessibilityRole="button" onPress={enter} style={s.enter}><Text style={s.black}>Abrir {title}  ›</Text></Pressable>
        <Pressable accessibilityRole="button" onPress={film} style={s.play}><Text style={s.gold}>Ver película</Text></Pressable>
      </View>
      <View style={s.bar}>
        <TextInput value={query} maxLength={80} autoCorrect={false} returnKeyType="search" onSubmitEditing={run}
          onChangeText={v=>{set(v);if(!v.trim())find('');}} style={s.input} placeholderTextColor="#AAB7C1"
          placeholder={key==='mercado'?'Buscar un producto o distrito':'¿Qué necesitás?'} accessibilityLabel="Buscar con Roxi"/>
        {(key==='mercado'||suggestion!==-1)&&<Pressable accessibilityRole="button" accessibilityLabel="Buscar" onPress={run} style={s.close}><Text style={s.arrow}>›</Text></Pressable>}
      </View>
      {suggestion!==-1&&<Pressable accessibilityRole="button" style={s.hint} onPress={()=>redirect(suggestion)}>
        <Text style={s.gold}>Ir a {showcases[suggestion].title}  ›</Text>
      </Pressable>}
      {key!=='mercado'&&query.trim().length>0&&suggestion<0&&<Text style={s.body}>Probá con «trabajo», «una casa» o «electricista».</Text>}
      {!!path&&<View style={s.list}>
        <Text style={s.headingText}>{search.trim()?'Resultados':'Publicaciones recientes'}</Text>
        {town&&!!items?.length&&<Text style={s.body}>Primero se muestran las coincidencias por nombre con {town}.</Text>}
        {unavailable?<Pressable onPress={()=>again(n=>n+1)} accessibilityRole="button" style={s.hint}>
          <Text style={s.gold}>No se pudo cargar. Reintentar  ›</Text>
        </Pressable>:items===null?<Text style={s.body}>Buscando en {title}…</Text>:
        !items.length?<Text style={s.body}>No hay publicaciones para mostrar.</Text>:
        localFirst(items,town).map(item=><Product key={item.id} item={item} open={()=>showItem(item)}/>)}
      </View>}
    </ScrollView>
  </View>;
}

const s=StyleSheet.create({
 sheet:{position:"absolute",left:0,top:0,right:0,bottom:0,zIndex:32,backgroundColor:'#050709'},
 heading:{height:58,alignItems:'center',flexDirection:'row',paddingHorizontal:8},
 title:{flex:1,fontSize:26,color:'#F7D59A',fontFamily:'serif',textAlign:'center',letterSpacing:1},
 close:{width:48,height:48,alignItems:'center',justifyContent:'center'},
 scroller:{paddingHorizontal:18,paddingBottom:38,gap:16},
 hero:{alignItems:'center',justifyContent:'center',paddingTop:4},
 actions:{flexDirection:'row',alignItems:'center',gap:10},
 enter:{flex:1,minHeight:49,borderRadius:26,backgroundColor:'#F2D199',padding:12,alignItems:'center',justifyContent:'center'},
 black:{fontSize:15,color:'#181408',textAlign:'center',fontWeight:'600'},
 play:{minHeight:48,paddingHorizontal:6,justifyContent:'center'},
 gold:{color:'#F7D297',fontSize:15},arrow:{color:'#F7D297',fontSize:28},
 body:{fontSize:13,color:'#AFC1CB'},text:{fontSize:16,color:'#F2F3EF'},
 tag:{color:'#F2D199',fontSize:10,letterSpacing:1.5},
 bar:{minHeight:48,flexDirection:'row',backgroundColor:'#10161B',borderRadius:15,borderWidth:1,borderColor:'#27343D'},
 input:{flex:1,fontSize:15,color:'#F8EFE2',paddingHorizontal:14,minHeight:48},
 hint:{minHeight:46,justifyContent:'center'},list:{gap:12},
 headingText:{fontSize:19,color:'#F0D9B2',fontFamily:'serif',marginTop:6},
 card:{flexDirection:'row',alignItems:'center',gap:14,paddingVertical:12,minHeight:74,borderTopWidth:1,borderColor:'#222A30'},
 photo:{height:84,width:84,borderRadius:12,backgroundColor:'#111A20'}
});
