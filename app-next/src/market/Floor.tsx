import {memo, useEffect, useRef} from 'react';
import {Animated, Easing, Image, StyleSheet, View} from 'react-native';
import {useAudioPlayer} from 'expo-audio';
import {colors} from './Light';
import {useState} from 'react';
import {floorHit,lightAt} from './roomLogic';
const cast=require('../../assets/districts/umbral/cast.png');
const soles=require('../../assets/districts/umbral/contact.png');
const silk=require('../../assets/districts/umbral/silk.png');
const drops=require('../../assets/districts/umbral/drizzle.png');
const star=require('../../assets/districts/nexus/star.png');

const hall=require('../../assets/districts/home/hall.webp');
const rays=require('../../assets/districts/nocturna/rays.png');
const surface=require('../../assets/districts/nocturna/pool.png');
const ripple=require('../../assets/districts/nocturna/tide.png');

const fill=StyleSheet.create({layer:{position:'absolute',top:0,left:0,width:'100%',height:'100%'}}).layer;

function useLight(live:boolean,ms:number) {
  const phase=useRef(new Animated.Value(0)).current;
  useEffect(()=>{
    if(!live){phase.setValue(0);return;}
    const a=Animated.loop(Animated.sequence([1,0].map(toValue=>Animated.timing(phase,{
      toValue,duration:ms,easing:Easing.inOut(Easing.sin),useNativeDriver:true,isInteraction:false,
    }))));
    a.start();
    return ()=>a.stop();
  },[phase,live,ms]);
  return (low:number,high:number)=>phase.interpolate({inputRange:[0,1],outputRange:[low,high]});
}

// A stationary room behind the controls. Feathered alpha leaves the face clear.
// Keep its horizon independent of the performer's movement towards Mirador.
export const Room=memo(function Room({id,live,sleep,rain=false,storm,sound}:{id:number|null;live:boolean;sleep:boolean;rain?:boolean;storm:boolean;sound:boolean}){
  const light=useLight(live,5400);
  const [sky,set]=useState(()=>lightAt(new Date()));
  useEffect(()=>{
    if(!live)return;
    const tick=()=>set(lightAt(new Date()));
    tick();const timer=setInterval(tick,60000);return ()=>clearInterval(timer);
  },[live]);
  return <View pointerEvents="none" style={[StyleSheet.absoluteFill,{mixBlendMode:"screen",opacity:sleep ? .39 : 1}]}>
    <Image source={hall} resizeMode="stretch" fadeDuration={0} style={[fill,{opacity:.89}]}/>
    {live&&<><Animated.Image source={rays} resizeMode="stretch" fadeDuration={0}
      style={[fill,{opacity:light(.04,.12),tintColor:sky.tint}]}/>
      <Animated.Image source={cast} resizeMode="stretch" fadeDuration={0}
        style={[fill,{top:'78%',height:'22%',opacity:light(.10,.23),tintColor:sky.tint}]}/>
      {rain&&<Rain/>}
      {storm&&<Thunder sound={sound}/>}
      {sky.holiday&&!rain&&<Winter/>}
      {sky.holiday&&<Animated.Image source={star} fadeDuration={0} resizeMode="stretch" style={{
        position:'absolute',left:'82%',top:'11%',width:'12%',height:'8%',opacity:light(.05,.64),tintColor:'#FFC675'}}/>}
    </>}
    {live&&<Animated.Image source={rays} resizeMode="stretch" fadeDuration={0}
      style={[fill,{opacity:light(.018,.054),tintColor:id===null?'#E9B975':colors[id]}]}/>}
  </View>;
});

export const Floor=memo(function Floor({width,id,beat,active,live,amber=false,cue}:{
  width:number;id:number|null;beat:number;active:boolean;live:boolean;amber?:boolean;cue?:string|null;
}){
  const wave=useRef(new Animated.Value(1)).current;
  const light=useLight(active&&live,3450);
  const thread=useLight(active&&live,2450);
  const sole=useRef(new Animated.Value(1)).current;
  const heel=useRef(new Animated.Value(1)).current;
  useEffect(()=>{
    if(!active||!live)return;
    const press=(v:Animated.Value,delay:number)=>Animated.sequence([Animated.delay(delay),
      Animated.timing(v,{toValue:0,duration:0,isInteraction:false,useNativeDriver:true}),
      Animated.timing(v,{toValue:1,duration:1180,easing:Easing.out(Easing.quad),isInteraction:false,useNativeDriver:true})]);
    if(cue==='hombro')return; // Four contacts already follow the two feet in this take.
    const seated=cue==='bota'||cue==='seat'||cue==='noche'||cue==='fuga';
    const sequence=Animated.parallel([press(sole,seated?1830:580),press(heel,seated?6480:1030)]);
    sequence.start();return ()=>{sequence.stop();sole.setValue(1);heel.setValue(1);};
  },[sole,heel,cue,active,live,beat]);
  const tint=amber?'#F9C66E':id===null?'#859DB7':colors[id];
  useEffect(()=>{
    if(!active||!live){wave.setValue(1);return;}
    wave.setValue(0);
    const a=Animated.timing(wave,{toValue:1,duration:1740,easing:Easing.out(Easing.cubic),useNativeDriver:true,isInteraction:false});
    a.start();
    return ()=>a.stop();
  },[wave,id,beat,active,live]);
  if(!width||!active)return null;
  return <View pointerEvents="none" style={{position:'absolute',left:-width*.125,top:'86.9%',width:width*1.15,height:width*.24}}>
    <Animated.Image fadeDuration={0} source={surface} resizeMode="stretch" style={[fill,{
      tintColor:tint,opacity:light(.31,.56),transform:[{scaleX:light(.92,1.07)}]}]}/>
    {live&&<>
      <Animated.Image source={require('../../assets/districts/eco/circuito.png')} resizeMode="stretch" fadeDuration={0}
        style={[fill,{left:-width*.24,width:width*1.63,tintColor:'#F1BA66',opacity:wave.interpolate({
          inputRange:[0,.32,.66,1],outputRange:[.07,.75,.38,.16]})}]}/>
      {[sole,heel].map((p,j)=><Animated.Image key={j} fadeDuration={0} source={ripple} resizeMode="stretch"
        style={[fill,{width:width*.57,height:width*.113,left:width*(j?.327:.126),top:width*.079,
          tintColor:'#EFC588',opacity:p.interpolate({inputRange:[0,.23,.49,1],outputRange:[0,.94,.58,0]}),
          transform:[{scale:p.interpolate({inputRange:[0,1],outputRange:[.075,1.24]})}]}]}/>)}
      <Animated.Image source={silk} fadeDuration={0} resizeMode="stretch" style={[fill,{
        tintColor:amber?'#FFC778':tint,opacity:thread(.18,.57),transform:[{translateX:thread(-width*.08,width*.08)},{scaleY:thread(.76,1.05)}]}]}/>
      <Animated.Image source={soles} fadeDuration={0} resizeMode="stretch" style={[fill,{
        width:width,left:width*.125,top:width*.023,tintColor:'#F3D5A3',opacity:light(.19,.43)}]}/>
    </>}
    {live&&<Animated.Image source={ripple} fadeDuration={0} resizeMode="stretch" style={[fill,{
      tintColor:tint,opacity:wave.interpolate({inputRange:[0,.23,.64,1],outputRange:[0,.96,.58,0]}),
      transform:[{scale:wave.interpolate({inputRange:[0,1],outputRange:[.1,1.31]})}]}]}/>}
  </View>;
});

function Rain(){
  const [height,measure]=useState(640);
  const t=useRef(new Animated.Value(0)).current;
  useEffect(()=>{
    const a=Animated.loop(Animated.timing(t,{toValue:1,duration:1610,easing:Easing.linear,useNativeDriver:true,isInteraction:false}));
    a.start();return ()=>a.stop();
  },[t]);
  return <View pointerEvents="none" onLayout={e=>measure(e.nativeEvent.layout.height)} style={[StyleSheet.absoluteFill,{overflow:'hidden'}]}>
    {[0,1].map(key=><Animated.Image key={key} source={drops} resizeMode="stretch" fadeDuration={0}
      style={[fill,{top:key===0?'-100%':'0%',opacity:.38,tintColor:'#B4DBFF',
        transform:[{translateY:t.interpolate({inputRange:[0,1],outputRange:[0,height]})}]}]}/>)}
    <Animated.Image source={ripple} fadeDuration={0} resizeMode="stretch" style={[fill,{
      left:'9%',top:'88%',width:'31%',height:'7%',tintColor:'#BAD6FC',
      opacity:t.interpolate({inputRange:[0,.25,1],outputRange:[0,.65,0]}),transform:[{scale:t}]}]}/>
  </View>;
}

// Use a plane inside this stage, below the touchable models. No gesture capture or audio focus.
export function Surface({width,height}:{width:number;height:number}){
  const [contact,set]=useState<ReturnType<typeof floorHit>>(null);
  const t=useRef(new Animated.Value(1)).current;
  useEffect(()=>{
    if(!contact)return;
    t.setValue(0);
    const echo=Animated.timing(t,{toValue:1,duration:1140,easing:Easing.out(Easing.quad),useNativeDriver:true,isInteraction:false});
    echo.start(({finished})=>{if(finished)set(null);});return ()=>echo.stop();
  },[contact,t]);
  return <View accessible={false} pointerEvents="box-only" style={{position:'absolute',left:0,right:0,bottom:0,height:'21%',overflow:'visible'}}
    onTouchStart={e=>set(floorHit(e.nativeEvent.locationX,e.nativeEvent.locationY+height*.79,width,height))}>
    {contact&&[0,1].map(n=><Animated.Image key={n} source={ripple} fadeDuration={0} resizeMode="stretch"
      style={{position:'absolute',width:contact.span,height:contact.span*.23,left:contact.x-contact.span*.5,top:contact.y-height*.79-contact.span*.115,
        tintColor:n?'#A1D1F5':'#FFCE80',opacity:t.interpolate({inputRange:[0,.13+.15*n,.47,1],outputRange:[0,n?.48:1,.49,0]}),
        transform:[{scale:t.interpolate({inputRange:[0,1],outputRange:[.035,n?.72:1.17]})}]}}/>)}
  </View>;
}

function Winter(){
  const [h,set]=useState(640);
  const t=useRef(new Animated.Value(0)).current;
  useEffect(()=>{
    const a=Animated.loop(Animated.timing(t,{toValue:1,duration:17300,easing:Easing.linear,useNativeDriver:true,isInteraction:false}));
    a.start();return ()=>a.stop();
  },[t]);
  return <View style={[StyleSheet.absoluteFill,{overflow:'hidden'}]} onLayout={e=>set(e.nativeEvent.layout.height)}>
    {[-1,0].map(i=><Animated.Image key={i} resizeMode="stretch" fadeDuration={0}
      source={require('../../assets/districts/eco/diciembre.png')} style={[fill,{
        opacity:.63,tintColor:'#FDD798',top:i*h,transform:[
          {translateX:t.interpolate({inputRange:[0,.5,1],outputRange:[-8,13,-8]})},
          {translateY:t.interpolate({inputRange:[0,1],outputRange:[0,h]})}]}]}/>)}
  </View>;
}
let lastThunder=0;
function Thunder({sound}:{sound:boolean}){
  const p=useAudioPlayer(require('../../assets/districts/eco/trueno.m4a'));
  const t=useRef(new Animated.Value(0)).current;
  const audible=useRef(sound);
  useEffect(()=>{audible.current=sound;if(!sound)p.pause();},[p,sound]);
  useEffect(()=>{
    if(Date.now()-lastThunder<145000)return;
    let alive=true;
    const flash=Animated.sequence([Animated.delay(8600),
      Animated.timing(t,{toValue:.36,duration:488,useNativeDriver:true,isInteraction:false}),
      Animated.timing(t,{toValue:0,duration:1950,useNativeDriver:true,isInteraction:false})]);
    flash.start();
    const timer=setTimeout(()=>{
      lastThunder=Date.now();
      if(alive&&audible.current){p.volume=.33;p.play();}
    },9260);
    return ()=>{alive=false;flash.stop();clearTimeout(timer);p.pause();};
  },[p,t]);
  return <Animated.Image source={rays} fadeDuration={0} resizeMode="stretch" style={[fill,{tintColor:'#D4E8FF',opacity:t}]}/>;
}
