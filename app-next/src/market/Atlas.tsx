import type { ComponentRef } from 'react';
import * as SecureStore from 'expo-secure-store';
import { useCallback, useEffect, useRef, useMemo, useState } from 'react';
import { Animated, Easing, Image, Keyboard, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useAuth } from '../../../mobile/src/business/auth';
import { apiRequest } from '../../../mobile/src/business/api';
import {mapPosts,validItem} from './presenceLogic';
import { S } from '../strings';
import { driver } from '../roxi/driver';
import { readPage, type ShopItem } from '../shop/paging';
import { around, locationUpdate, area, camera, daylight, flatten, locate, nearest, region, searchPlaces, type Place } from './geography';

// GeoNames, CC BY 4.0. Adapted from the platform's settlement seed. Load only on demand.
function catalog():Place[]{return require('./places.json');}
const world=require('../../assets/districts/genesis/atlas.png');
const countries=['MX','GT','BZ','SV','HN','NI','CR','PA'];
type Choice={account:string;code:string;label:string;saved:boolean};
export function usePlace(){
  const {member,status}=useAuth();
  const account=member?'member.'+member.yayId.replace(/[^a-zA-Z0-9._]/g,c=>'-'+c.charCodeAt(0).toString(16)+'-')
    :status==='signed_out'?'guest':'';
  const key='nexus.atlas.v1.'+account;
  const [choice,set]=useState<Choice|null>(null);
  const [error,warn]=useState(false);
  const [time,refresh]=useState(()=>daylight(new Date().getHours()));
  const version=useRef(0);
  const writes=useRef(Promise.resolve());
  useEffect(()=>{
    const id=++version.current;
    set(null);warn(false);
    if(!account)return;
    void writes.current.then(()=>SecureStore.getItemAsync(key)).then(code=>{
      if(id!==version.current||!code)return;
      const p=catalog().find(row=>row[0]===code);
      if(p)set({account,code,label:p[1],saved:true});
    }).catch(()=>undefined);
    return ()=>{version.current++;};
  },[account,key]);
  useEffect(()=>{
    const timer=setInterval(()=>refresh(daylight(new Date().getHours())),60000);
    return ()=>clearInterval(timer);
  },[]);
  const change=useCallback((p:Place|null,save:boolean)=>{
    if(!account)return;
    const id=++version.current;
    warn(false);
    set(p?{account,code:p[0],label:p[1],saved:save}:null);
    writes.current=writes.current.then(()=>p&&save?SecureStore.setItemAsync(key,p[0]):
      SecureStore.deleteItemAsync(key)).catch(()=>{
      if(id===version.current){warn(true);set(v=>v&&{...v,saved:false});}
    });
  },[account,key]);
  return {account,place:choice?.account===account?choice:null,change,enabled:!!account,error,time,first:member?.firstName?.trim()||''};
}

function Beacon({motion}:{motion:boolean}){
  const wave=useRef(new Animated.Value(0)).current;
  useEffect(()=>{
    if(!motion)return;
    const scan=Animated.loop(Animated.timing(wave,{toValue:1,duration:2300,easing:Easing.out(Easing.quad),
      useNativeDriver:true,isInteraction:false}));
    scan.start();return ()=>scan.stop();
  },[wave,motion]);
  return <>
    {motion&&<Animated.View style={[s.radar,{opacity:wave.interpolate({inputRange:[0,.19,1],outputRange:[0,.88,0]}),
      transform:[{scale:wave.interpolate({inputRange:[0,1],outputRange:[.5,3.2]})}]}]}/>}
    <View style={s.center}/>
  </>;
}

import {granadaCode} from './roomLogic';
export function Atlas({exit,profile,motion,exhibit}:{exhibit?:()=>void;exit:()=>void;profile:ReturnType<typeof usePlace>;motion:boolean}){
  const {place,change,enabled,error,time,first}=profile;
  const all=catalog();
  const [pin,select]=useState(()=>all.find(row=>row[0]===place?.code)??all.find(row=>row[1]==='Managua')??all[0]);
  const [remember,keep]=useState(!!place?.saved);
  const nearby=useMemo(()=>around(all,pin),[all,pin]);
  const [country,choose]=useState('');
  const [query,type]=useState('');
  const [zoom,magnify]=useState(1);
  const [latest,items]=useState<ShopItem[]|null>(null);
  const [offline,failed]=useState(false);
  const list=useRef<ComponentRef<typeof ScrollView>>(null);
  const hits=useMemo(()=>searchPlaces(all,query,country),[all,query,country]);
  const point=locate(pin),view=camera(pin,zoom);
  const [bounds,set]=useState({width:1,height:1});
  const move=(p:Place,scale=zoom)=>{
    Keyboard.dismiss();select(p);magnify(scale);choose(region(p));type('');
    keep(place?.code===p[0]&&place.saved);
    list.current?.scrollTo({x:0,animated:false});
  };
  useEffect(()=>{
    let current=true;
    void apiRequest('/api/mobile/v1/feed/mercadito?page=1',{timeoutMs:4800}).then(response=>{
      if(!current)return;
      if(response.ok)items(readPage(response.body).items.filter(item=>validItem(item,'mercado')));else failed(true);
    }).catch(()=>{if(current)failed(true);});
    return ()=>{current=false;};
  },[]);
  const activity=useMemo(()=>mapPosts(all,latest??[]),[all,latest]);
  const local=latest?.filter(x=>typeof x.place==='string'&&flatten(x.place)===flatten(pin[1])&&
    typeof x.title==='string'&&typeof x.path==='string'&&x.path.startsWith('/mercadito/')).slice(0,4);

  return <View style={s.root} accessibilityViewIsModal>
    <View style={s.head}>
      <Text style={s.title} accessibilityRole="header">{S.atlas}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={S.backToDistricts} onPress={exit}
        style={s.close}><Text style={s.gold}>{S.close}</Text></Pressable>
    </View>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.body}>
      <Text style={s.subtitle}>{S.localGreeting[time]}{first?', '+first:''}</Text>
      <TextInput value={query} onChangeText={v=>{type(v);list.current?.scrollTo({x:0,animated:false});}}
        placeholderTextColor="#96A4AE" placeholder={S.findTown} accessibilityLabel={S.findTown} maxLength={65}
        returnKeyType="search" onSubmitEditing={()=>{if(hits[0])move(hits[0],4);}} style={s.search}/>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        {['',...countries].map(code=><Pressable key={code} accessibilityRole="button"
          accessibilityState={{selected:country===code}} style={s.chip} onPress={()=>{
            if(!code){choose('');magnify(1);type('');Keyboard.dismiss();return;}
            const p=all.find(v=>region(v)===code);
            if(p)move(p,code==='MX'?1.5:3);
          }}><Text style={code===country?s.gold:s.grey}>{code||S.allPlaces}</Text></Pressable>)}
      </ScrollView>
      <ScrollView ref={list} horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={s.results}>
        {!hits.length&&<Text style={s.empty}>{S.noPlaces}</Text>}
        {hits.map(p=><Pressable key={p[0]} accessibilityRole="button" style={s.match}
          onPress={()=>move(p,5)}><Text style={p===pin?s.gold:s.text}>{p[1]}</Text><Text style={s.small}>{area(p)}</Text></Pressable>)}
      </ScrollView>
      <View style={s.canvas}>
        <View style={{position:'absolute',width:`${zoom*100}%`,height:`${zoom*100}%`,left:`${view.left*100}%`,top:`${view.top*100}%`}}>
          <Image source={world} resizeMode="stretch" fadeDuration={0} style={s.image}/>
          {zoom>=3&&nearby.map(({p})=>{
            const q=locate(p);
            return <View key={p[0]} style={[s.near,{left:`${q.x*100}%`,top:`${q.y*100}%`}]}/>;
          })}
          {activity.map(({place:p})=>{
            if(p[0]===pin[0])return null;
            const q=locate(p);
            return <View key={p[0]} style={[s.post,{left:`${q.x*100}%`,top:`${q.y*100}%`}]}/>;
          })}
          <View style={[s.dot,{left:`${point.x*100}%`,top:`${point.y*100}%`}]}><Beacon motion={motion}/></View>
        </View>
        <Pressable style={StyleSheet.absoluteFill} accessible={false} onLayout={e=>set(e.nativeEvent.layout)}
          onPress={e=>{
            const {locationX,locationY}=e.nativeEvent;
            const p=nearest(all,(locationX/bounds.width-view.left)/view.zoom,
              (locationY/bounds.height-view.top)/view.zoom,view.zoom);
            if(p)move(p,Math.max(3,view.zoom));
          }}/>
        <Pressable style={s.zoom} accessibilityRole="button" accessibilityLabel={S.atlasZoom}
          onPress={()=>magnify(zoom>=5?1:zoom<2?3:5)}><Text style={s.gold}>{zoom>=5?'−':'+'}</Text></Pressable>
      </View>
      <View style={s.pair}>
        <Text style={s.place} numberOfLines={2}>{pin[1]}</Text><Text style={[s.small,{maxWidth:'46%'}]} numberOfLines={2}>{area(pin)}</Text>
      </View>
      {pin[0]===granadaCode&&exhibit&&<Pressable accessibilityRole="button" onPress={exhibit}
        style={{alignSelf:'flex-start',minHeight:46,justifyContent:'center'}}><Text style={s.gold}>Ver Granada en miniatura  ›</Text></Pressable>}
      {nearby.length>0&&<ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled"
        contentContainerStyle={s.neighbors}>{nearby.map(({p,distance})=>
        <Pressable accessibilityRole="button" key={p[0]} onPress={()=>move(p,5)} style={s.neighbor}>
          <Text style={s.text}>{p[1]}</Text>
          <Text style={s.small}>{distance<1?'< 1':Math.round(distance)} km</Text>
        </Pressable>)}</ScrollView>}
      {activity.length>0&&<>
        <Text style={s.small}>Con publicaciones en esta página de Mercadito</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.activity}>
          {activity.map(({place:p,count})=><Pressable key={p[0]} accessibilityRole="button"
            accessibilityLabel={p[1]+', '+count+(count===1?' publicación':' publicaciones')}
            onPress={()=>move(p,5)} style={s.spot}>
            <View style={s.spotDot}/><Text style={s.gold}>{p[1]} · {count}</Text>
          </Pressable>)}
        </ScrollView>
      </>}
      <Text style={s.grey}>{S.atlasHint}</Text>
      <View style={s.pair}>
        <Pressable accessibilityRole="button" disabled={!enabled} style={s.primary} onPress={()=>{
          if(locationUpdate(place?.code,!!place?.saved,pin[0],remember)!=='unchanged')change(pin,remember);
          exit();
        }}><Text style={s.ink}>{S.atlasApply}</Text></Pressable>
        <Pressable accessibilityRole="switch" disabled={!enabled} accessibilityState={{checked:remember}}
          onPress={()=>keep(v=>!v)} style={s.secondary}>
          <Text style={s.gold}>{remember?'✓ ':''}{S.atlasSave}</Text>
        </Pressable>
      </View>
      {error&&<Text accessibilityLiveRegion="polite" style={s.text}>{S.atlasError}</Text>}
      {!!place&&<Pressable accessibilityRole="button" style={s.clear} onPress={()=>{keep(false);change(null,false);}}>
        <Text style={s.grey}>{S.atlasClear} · {place.label}</Text></Pressable>}
      <Text style={s.section}>{S.atlasPosts}</Text>
      {!!local?.length&&<Text style={s.grey}>{S.atlasLocal}</Text>}
      {local?.length?local.map(x=><Pressable key={x.id} accessibilityRole="button" style={s.row}
        onPress={()=>{if(driver.go(x.path))exit();}}>
        <Text numberOfLines={2} style={s.text}>{x.title}</Text>
        <Text style={s.gold}>{x.detail}  ›</Text>
      </Pressable>):<Text style={s.grey}>{offline?S.atlasOffline:latest?S.atlasEmpty:S.atlasLoading}</Text>}
      <Text style={s.credit}>{S.atlasSource}</Text>
    </ScrollView>
  </View>;
}
const s=StyleSheet.create({
  root:{position:'absolute',left:0,top:0,right:0,bottom:0,zIndex:20,backgroundColor:'#070A0D'},
  head:{height:52,paddingLeft:20,paddingRight:8,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},
  title:{color:'#F8D297',fontSize:24,letterSpacing:3,fontFamily:'serif'},
  close:{width:48,height:48,alignItems:'center',justifyContent:'center'},
  body:{paddingHorizontal:18,paddingBottom:36},
  subtitle:{color:'#D2D9DA',fontSize:15,marginBottom:12},
  search:{color:'#F1EDE6',backgroundColor:'#101B21',borderRadius:14,minHeight:46,paddingHorizontal:14,fontSize:16,borderWidth:1,borderColor:'#27363E'},
  chip:{minWidth:44,minHeight:44,alignItems:'center',justifyContent:'center',paddingHorizontal:7},
  results:{minHeight:55,marginBottom:8},
  match:{paddingVertical:7,paddingRight:20,minWidth:78,justifyContent:'center'},
  gold:{color:'#FCD492',fontSize:15},grey:{color:'#A9BBC3',fontSize:14,lineHeight:20},
  text:{color:'#F1EDE6',fontSize:15},small:{color:'#9CAFB9',fontSize:11,letterSpacing:1,marginTop:3},
  empty:{paddingVertical:16,color:'#B3C9D2'},
  canvas:{width:'100%',aspectRatio:1920/1216,backgroundColor:'#071119',overflow:'hidden',borderRadius:17,borderWidth:1,borderColor:'#25353C'},
  image:{width:'100%',height:'100%'},
  radar:{position:'absolute',width:18,height:18,borderWidth:.8,borderRadius:9,borderColor:'#FFDD98'},
  activity:{gap:20,paddingBottom:9},
  spot:{flexDirection:'row',gap:7,alignItems:'center',minHeight:44},
  spotDot:{backgroundColor:'#FEC76E',width:6,height:6,borderRadius:4},
  post:{position:'absolute',width:9,height:9,borderRadius:5,borderWidth:2,borderColor:'#FFE4A3',
    backgroundColor:'#986029',marginLeft:-4.5,marginTop:-4.5},
  near:{position:'absolute',width:4,height:4,borderRadius:2,marginTop:-2,marginLeft:-2,backgroundColor:'#79DCE6'},
  neighbors:{gap:10,paddingBottom:14},
  neighbor:{minHeight:48,paddingHorizontal:12,paddingVertical:7,borderRadius:12,borderColor:'#24424C',borderWidth:1},
  dot:{position:'absolute',width:20,height:20,marginLeft:-10,marginTop:-10,alignItems:'center',justifyContent:'center',
    backgroundColor:'#FFC96554',borderColor:'#FFDA8A',borderWidth:1,borderRadius:12},
  center:{width:7,height:7,borderRadius:4,backgroundColor:'#FFF4D1'},
  zoom:{position:'absolute',left:9,bottom:8,width:44,height:44,borderRadius:22,alignItems:'center',justifyContent:'center',backgroundColor:'#071016CC'},
  pair:{flexDirection:'row',alignItems:'center',gap:12,marginVertical:12},
  place:{color:'#F4E9D5',fontFamily:'serif',fontSize:24,flex:1},
  primary:{flex:1,alignItems:'center',justifyContent:'center',minHeight:48,backgroundColor:'#F0CD91',borderRadius:14,paddingHorizontal:6},
  ink:{fontSize:15,color:'#191611',fontWeight:'600',textAlign:'center'},
  secondary:{maxWidth:'48%',minHeight:48,justifyContent:'center',paddingHorizontal:6},
  clear:{minHeight:44,justifyContent:'center'},
  section:{color:'#EBD1A5',fontSize:16,marginTop:16,marginBottom:9},
  row:{gap:5,paddingVertical:13,borderBottomWidth:1,borderColor:'#223038'},
  credit:{fontSize:11,color:'#81989E',marginTop:20,lineHeight:17},
});
