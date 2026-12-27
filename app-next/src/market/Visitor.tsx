import {useEffect,useRef,useState} from 'react';
import {Animated,Easing,StyleSheet,View} from 'react-native';
import {useAudioPlayer} from 'expo-audio';
import {perchSize} from './glass';
import {Frames} from './Contact';

const atlas=require('../../assets/districts/eco/atalaya.webp');
const feather=require('../../assets/districts/nexus/feather.png');
const wings=require('../../assets/districts/eco/alas.m4a');

function Bird({size,roost,sound}:{size:number;roost:boolean;sound:boolean}){
  const frame=useRef(new Animated.Value(0)).current;
  const foley=useAudioPlayer(wings);
  const enabled=useRef(sound);
  useEffect(()=>{
    enabled.current=sound;
    if(!sound)foley.pause();
  },[sound,foley]);
  useEffect(()=>{
    foley.volume=.38;
    if(enabled.current)foley.play();
    return ()=>foley.pause();
  },[foley]);
  useEffect(()=>{
    const go=(i:number,duration:number)=>Animated.timing(frame,{
      toValue:i/36,duration,easing:Easing.linear,useNativeDriver:true,isInteraction:false,
    });
    const flight=(n:number,ms:number)=>Array.from({length:n},()=>[go(0,0),go(15.97,ms)]).flat();
    const sequence=Animated.sequence(roost?
      [...flight(4,495),go(24,360),go(30,365),go(35.5,323),Animated.delay(89),go(22,281),go(16,167),...flight(4,506)]:
      flight(12,471));
    sequence.start();return ()=>sequence.stop();
  },[frame,roost]);
  return <Frames side={6} source={atlas} time={frame} size={size}/>;
}

export function Perch({play,x,y,width,sound,ceiling}:{ceiling:number;play:boolean;x:number;y:number;width:number;sound:boolean}){
  const [show,set]=useState(false);
  const played=useRef(false);
  const t=useRef(new Animated.Value(0)).current;
  useEffect(()=>{
    if(!play||played.current){set(false);return;}
    const move=Animated.timing(t,{toValue:5.6,duration:5600,easing:Easing.linear,useNativeDriver:true,isInteraction:false});
    const timer=setTimeout(()=>{
      played.current=true;
      set(true);move.start(({finished})=>{if(finished)set(false);});
    },4050);
    return ()=>{clearTimeout(timer);move.stop();};
  },[play,t]);
  if(!show||!play)return null;
  const size=perchSize(width,y,ceiling);
  if (size<32) return null;
  const curve=(range:number[])=>t.interpolate({
    inputRange:[0,.79,1.46,1.99,2.34,2.49,3.27,3.66,4.36,5.6],outputRange:range,extrapolate:'clamp'});
  return <Animated.View pointerEvents="none" style={{position:'absolute',width:size,height:size,
    left:x-size*.5,top:y-size*.658,opacity:curve([0,.96,1,1,1,1,1,1,1,0]),
    transform:[{translateX:curve([.68,.36,.115,.016,0,0,0,.025,.26,.88].map(f=>width*f))},
      {translateY:curve([-.76,-.36,-.24,-.134,.01,0,0,-.17,-.65,-1.17].map(f=>size*f))},
      {scale:curve([.39,.62,.87,1,1,1,1,1,.86,.44])}]}}>
    <Bird size={size} roost sound={sound}/>
  </Animated.View>;
}

export function Snatch({clock,width,sound}:{clock:Animated.Value;width:number;sound:boolean}){
  const size=width*.287;
  const curve=(range:number[])=>clock.interpolate({inputRange:[0,1,1.76,2.53,3.16,3.71,4.42,5.25,5.9],
    outputRange:range,extrapolate:'clamp'});
  return <Animated.View pointerEvents="none" style={{position:'absolute',left:-size*.5,top:-size*.5,width:size,height:size,
    opacity:curve([0,0,1,1,1,1,1,.9,0]),transform:[
      {translateX:curve([.1,.1,.51,.826,.636,.711,.826,.45,.1].map(f=>width*f))},
      {translateY:curve([.14,.14,.132,.312,.108,.101,.312,.117,.052].map(f=>width*f))}]}}>
    <Bird size={size} roost={false} sound={sound}/>
  </Animated.View>;
}

// A feather is handed over only when the saved search actually returned a new listing.
export function Delivery({width,height,sound}:{width:number;height:number;sound:boolean}){
  const t=useRef(new Animated.Value(0)).current;
  const [over,set]=useState(false);
  useEffect(()=>{
    const glide=Animated.timing(t,{toValue:1,duration:4650,easing:Easing.linear,isInteraction:false,useNativeDriver:true});
    glide.start(({finished})=>{if(finished)set(true);});return ()=>glide.stop();
  },[t]);
  if(over)return null;
  const size=Math.min(122,width*.34,height*.58);
  const curve=(r:number[])=>t.interpolate({inputRange:[0,.21,.42,.61,.79,1],outputRange:r});
  return <View pointerEvents="none" style={StyleSheet.absoluteFill}>
    <Animated.View style={{position:'absolute',top:0,left:-size*.5,width:size,height:size,
      opacity:curve([0,1,1,1,0,0]),transform:[{translateX:curve([.02,.32,.66,.81,1.15,1.22].map(f=>f*width))},
        {translateY:curve([22,8,0,0,26,40])}]}}>
      <Bird size={size} roost={false} sound={sound}/>
    </Animated.View>
    <Animated.Image source={feather} fadeDuration={0} style={{position:'absolute',width:size*.61,height:size*.61,
      opacity:curve([0,0,1,1,1,0]),transform:[
        {translateX:curve([.09,.27,.57,.45,.61,.73].map(f=>f*width))},
        {translateY:curve([.05,.11,.14,.29,.51,.78].map(f=>f*height))},
        {rotate:t.interpolate({inputRange:[0,.21,.42,.61,.79,1],outputRange:['0deg','-17deg','-29deg','18deg','-12deg','32deg']})}]}}/>
  </View>;
}
