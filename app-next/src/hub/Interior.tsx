import { memo, useContext, type ReactNode } from 'react';
import { Animated, Image, StyleSheet, View } from 'react-native';
import Svg, { Defs, Ellipse, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { finishFor } from '../market/interiors';
import { Scroll } from './kit';
import { leaning } from './senses';

const hall = require('../../assets/districts/home/hall.webp');

// Decorative layers never take touches from a model. One local stone texture,
// a small vector engraving and a light driven by the room's existing sensors.
const Setting = memo(function Setting({district}:{district:string}) {
  const {cut,edge,stone,light}=finishFor(district);
  return <View pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
    <Image source={hall} resizeMode="stretch" fadeDuration={0} style={styles.stone} />
    <Svg width="100%" height="100%" viewBox="0 0 360 200" preserveAspectRatio="none">
      <Defs>
        <LinearGradient id="wall" x1="0" y1="0" x2="0" y2="100%">
          <Stop offset="0" stopColor={stone} stopOpacity=".85"/>
          <Stop offset="0.72" stopColor={stone} stopOpacity=".25"/>
          <Stop offset="1" stopColor="#030509" stopOpacity=".96"/>
        </LinearGradient>
        <RadialGradient id="shadow" cx="50%" cy="50%" rx="50%" ry="50%">
          <Stop offset="0" stopColor="#000000"/>
          <Stop offset="0.64" stopColor="#000000" stopOpacity=".93"/>
          <Stop offset="1" stopColor="#000000" stopOpacity="0"/>
        </RadialGradient>
        <RadialGradient id="foot" cx="50%" cy="50%" rx="50%" ry="50%">
          <Stop offset="0" stopColor={edge} stopOpacity=".32"/>
          <Stop offset="1" stopColor={edge} stopOpacity="0"/>
        </RadialGradient>
        <LinearGradient id="rim" x1="0" y1="0" x2="100%" y2="0">
          <Stop offset="0" stopColor={edge} stopOpacity="0"/>
          <Stop offset="0.28" stopColor={edge}/>
          <Stop offset="0.53" stopColor={light}/>
          <Stop offset="1" stopColor={edge} stopOpacity="0"/>
        </LinearGradient>
      </Defs>
      <Rect width="360" height="200" fill="url(#wall)"/>
      <Path d={cut} stroke={edge} strokeOpacity=".43" strokeWidth=".75" fill="none"/>
      <Path d={cut} transform="translate(360 0) scale(-1 1)" stroke={edge} strokeOpacity=".3" strokeWidth=".75" fill="none"/>
      <Ellipse cx="180" cy="100" rx="135" ry="146" fill="url(#shadow)"/>
      <Ellipse cx="180" cy="166" rx="168" ry="23" fill="url(#foot)"/>
      <Ellipse cx="180" cy="165" rx="117" ry="13" stroke="url(#rim)" strokeWidth=".9" fill="#08090A" fillOpacity=".62"/>
      <Path d="M30 195H330" stroke="url(#rim)" strokeWidth=".8"/>
    </Svg>
  </View>;
});

export function Interior({district, motion, children}:{district:string; motion:boolean; children:ReactNode}){
  const {edge}=finishFor(district);
  const scroll=useContext(Scroll);
  return <View style={[styles.window,{borderColor:edge+'38'}]}>
    <Setting district={district}/>
    {motion && scroll && <Animated.View pointerEvents="none" style={[styles.light,{
      opacity:scroll.interpolate({inputRange:[0,290],outputRange:[1,0],extrapolate:'clamp'}),
      backgroundImage:'linear-gradient(112deg, transparent 25%, '+edge+'22 42%, transparent 61%)',
      transform:[{translateX:leaning.x.interpolate({inputRange:[-1,1],outputRange:[-105,105],extrapolate:'clamp'})}],
    }]}/>}
    {children}
  </View>;
}
const styles=StyleSheet.create({
  window:{backgroundColor:'#050608',borderRadius:22,borderWidth:StyleSheet.hairlineWidth,overflow:'hidden'},
  stone:{position:'absolute',width:'100%',height:'100%',opacity:.47},
  light:{position:'absolute',top:0,bottom:0,left:-110,right:-110},
});
