import {memo, useEffect, useRef} from 'react';
import {Animated, Easing, Image, StyleSheet, View} from 'react-native';
import {colors} from './Light';

const hall=require('../../assets/districts/nocturna/room.png');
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
export const Room=memo(function Room({id,live,sleep}:{id:number|null;live:boolean;sleep:boolean}){
  const light=useLight(live,5400);
  return <View pointerEvents="none" style={[StyleSheet.absoluteFill,{opacity:sleep ? .39 : 1}]}>
    <Image source={hall} resizeMode="stretch" fadeDuration={0} style={fill}/>
    {live&&<Animated.Image source={rays} resizeMode="stretch" fadeDuration={0}
      style={[fill,{opacity:light(.04,.19),tintColor:id===null?'#E9B975':colors[id]}]}/>}
  </View>;
});

export const Floor=memo(function Floor({width,id,beat,active,live,amber=false}:{
  width:number;id:number|null;beat:number;active:boolean;live:boolean;amber?:boolean;
}){
  const wave=useRef(new Animated.Value(1)).current;
  const light=useLight(active&&live,3450);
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
    {live&&<Animated.Image source={ripple} fadeDuration={0} resizeMode="stretch" style={[fill,{
      tintColor:tint,opacity:wave.interpolate({inputRange:[0,.23,.64,1],outputRange:[0,.96,.58,0]}),
      transform:[{scale:wave.interpolate({inputRange:[0,1],outputRange:[.1,1.31]})}]}]}/>}
  </View>;
});
