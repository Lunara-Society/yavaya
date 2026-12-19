import { memo, useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { colors } from './Light';
const disc=require('../../assets/districts/genesis/disc.png');
const flare=require('../../assets/districts/nexus/star.png');

export const Floor=memo(function Floor({width,id,beat,active,live,amber=false}:{
  width:number;id:number|null;beat:number;active:boolean;live:boolean;amber?:boolean;
}){
  const wave=useRef(new Animated.Value(1)).current;
  const breath=useRef(new Animated.Value(0)).current;
  const tint=amber?'#F9C66E':id===null?'#6994B1':colors[id];
  useEffect(()=>{
    if(!active||!live){wave.setValue(1);return;}
    wave.setValue(0);
    const a=Animated.timing(wave,{toValue:1,duration:1400,easing:Easing.out(Easing.cubic),useNativeDriver:true});
    a.start();
    return ()=>a.stop();
  },[wave,id,beat,active,live]);
  useEffect(()=>{
    if(!active||!live){breath.setValue(0);return;}
    const a=Animated.loop(Animated.sequence([1,0].map(toValue=>Animated.timing(breath,
      {toValue,duration:2900,easing:Easing.inOut(Easing.sin),useNativeDriver:true}))));
    a.start();
    return ()=>a.stop();
  },[breath,active,live]);
  if(!width||!active)return null;
  const light=(lo:number,hi:number)=>breath.interpolate({inputRange:[0,1],outputRange:[lo,hi]});
  return <View pointerEvents="none" style={[s.floor,{width,height:width*.18}]}>
    <Animated.Image fadeDuration={0} source={disc} resizeMode="stretch" style={[s.surface,{tintColor:tint,
      opacity:light(.26,.47),transform:[{scaleX:light(.91,1.03)}]}]}/>
    <Animated.Image fadeDuration={0} source={flare} resizeMode="stretch" style={[s.light,{tintColor:tint,opacity:light(.29,.46)}]}/>
    {live&&<Animated.View style={[s.ring,{borderColor:tint,borderRadius:width,
      opacity:wave.interpolate({inputRange:[0,.2,.7,1],outputRange:[0,.62,.24,0]}),
      transform:[{scale:wave.interpolate({inputRange:[0,1],outputRange:[.09,1]})}]}]}/>}
  </View>;
});
const s=StyleSheet.create({
  floor:{position:'absolute',left:'-5.6%',top:'89.1%'},
  surface:{width:'100%',height:'100%'},
  light:{position:'absolute',left:'15%',top:'32%',width:'70%',height:'27%'},
  ring:{position:'absolute',left:'4%',top:'21%',width:'92%',height:'54%',borderWidth:1},
});
