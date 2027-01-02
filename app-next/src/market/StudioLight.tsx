import {memo, useLayoutEffect, useRef} from 'react';
import {Animated, Easing, StyleSheet} from 'react-native';
import Svg, {Defs, LinearGradient, Path, RadialGradient, Rect, Stop} from 'react-native-svg';
import {finishFor} from './interiors';
import type {Subject} from './studioActions';
import {room} from './studioLayout';

// Light is painted in the same photograph coordinates as the aperture. It
// stops at the silhouettes of the chair, table and desk. No second decoder.
export function studioTone(district:string, subject:Subject) {
  if (district==='salud') return '#FC615F';
  if (district==='campo') return '#CCDE77';
  if (district==='mercado' && subject==='moto') return '#56C3DB';
  if (district==='mercado' && subject==='zapatos') return '#F3885F';
  return finishFor(district).edge;
}

export const StudioLight=memo(function StudioLight({tone,active,from}:{
  tone:string;active:boolean;from:number;
}) {
  const progress=useRef(new Animated.Value(active?0:1)).current;
  useLayoutEffect(()=>{
    if (!active) { progress.setValue(1); return; }
    progress.setValue(0);
    const on=Animated.timing(progress,{toValue:1,duration:680,easing:Easing.out(Easing.cubic),
      useNativeDriver:true,isInteraction:false});
    on.start();
    return ()=>on.stop();
  },[active,progress,tone,from]);
  const glow=useRef(new Animated.Value(0)).current;
  useLayoutEffect(()=>{
    if(!active) {glow.setValue(0);return;}
    const breathe=Animated.loop(Animated.timing(glow,{toValue:1,duration:5200,
      easing:Easing.linear,isInteraction:false,useNativeDriver:true}));
    breathe.start();
    return ()=>breathe.stop();
  },[active,glow]);
  const turn=progress.interpolate({inputRange:[0,1],outputRange:[(from-.5)*26,0]});
  return <Animated.View pointerEvents="none" importantForAccessibility="no-hide-descendants"
    style={[StyleSheet.absoluteFill,{opacity:Animated.multiply(
      progress.interpolate({inputRange:[0,.54,1],outputRange:[.16,1,.94]}),
      glow.interpolate({inputRange:[0,.5,1],outputRange:[.65,1,.65]})),
      transform:[{translateX:turn}]}]}>
    <Svg width="100%" height="100%" viewBox={'0 0 '+room.width+' '+room.height} preserveAspectRatio="none">
      <Defs>
        <RadialGradient id="pool" cx="50%" cy="10%" rx="50%" ry="94%">
          <Stop stopColor={tone} stopOpacity={.65} offset="0"/>
          <Stop stopColor={tone} stopOpacity={.21} offset="0.47"/>
          <Stop stopColor={tone} stopOpacity={0} offset="1"/>
        </RadialGradient>
        <LinearGradient id="glint" x1="0%" y1="0%" x2="100%" y2="0%">
          <Stop stopColor={tone} stopOpacity={0} offset="0"/>
          <Stop stopColor={tone} stopOpacity={.48} offset="0.46"/>
          <Stop stopColor={tone} stopOpacity={.14} offset="0.56"/>
          <Stop stopColor={tone} stopOpacity={0} offset="1"/>
        </LinearGradient>
        <RadialGradient id="spill" cx="50%" cy="50%" rx="50%" ry="50%">
          <Stop stopColor={tone} stopOpacity={.52} offset="0"/>
          <Stop stopColor={tone} stopOpacity={0} offset="1"/>
        </RadialGradient>
      </Defs>
      <Rect x="194" y="0" width="1160" height="618" fill="url(#spill)" opacity={.68}/>
      <Rect x="324" y="80" width="222" height="469" fill="url(#spill)"/>
      <Rect x="1002" y="80" width="222" height="456" fill="url(#spill)"/>
      <Path d="M731 553 H1033 V644 L1292 864 H535 L710 704 726 616Z" fill="url(#pool)"/>
      <Path d="M738 553H834L882 864H701Z" fill="url(#glint)" opacity={.48}/>
      <Path d="M972 552H1030L1031 648 1121 864H934Z" fill="url(#glint)" opacity={.34}/>
      <Rect x="386" y="506" width="776" height="2" fill="url(#glint)"/>
      <Rect x="386" y="145" width="776" height="2" fill="url(#glint)"/>
    </Svg>
  </Animated.View>;
});
