import type {ReactNode} from 'react';
import {useState} from 'react';
import {Animated,StyleSheet,View} from 'react-native';
import {useTurntable} from './useTurntable';
import {worldPeriod,type World} from './aurora';

type Rotation=World|'moto'|'granada'|'managua';
const assets:Record<Rotation,()=>number>={
  moto:()=>require('../../assets/districts/umbral/moto.webp'),
  managua:()=>require('../../assets/districts/vida/managua.webp'),
  granada:()=>require('../../assets/districts/umbral/granada.webp'),
  mercado:()=>require('../../assets/districts/aurora/mercado.webp'),
  salud:()=>require('../../assets/districts/aurora/salud.webp'),
  trabajo:()=>require('../../assets/districts/aurora/trabajo.webp'),
  hogar:()=>require('../../assets/districts/aurora/hogar.webp'),
  campo:()=>require('../../assets/districts/aurora/campo.webp'),
  diaspora:()=>require('../../assets/districts/aurora/diaspora.webp'),
};
// Each frame is an independently rendered camera angle. One texture per
// selected district. The rail and directory keep their compact sheets.
const steps=Array.from({length:36},(_,i)=>[i,i+.99999]).flat();
function offset(frame:Animated.Value,size:number,col:boolean) {
  return frame.interpolate({inputRange:steps,extrapolate:'clamp',
    outputRange:steps.map(n=>-size*(col?Math.floor(n)%6:Math.floor(n/6)))});
}
type Props={name:Rotation;size:number;live:boolean;interactive?:boolean;fallback?:ReactNode;clock?:Animated.Value};
export function WorldModel({name,size,live,interactive=false,fallback,clock}:Props) {
  const [failed,setFailed]=useState(false);
  const {frame,drag,step}=useTurntable('orbit',size,live && !clock && !failed,0,worldPeriod);
  const active=clock??frame;
  if(failed)return <>{fallback}</>;
  return <View accessible={interactive} accessibilityRole={interactive?'adjustable':undefined}
    accessibilityLabel={interactive?'Girar modelo':undefined}
    accessibilityActions={interactive?[{name:'increment'},{name:'decrement'}]:undefined}
    onAccessibilityAction={e=>step(e.nativeEvent.actionName==='increment'?1:-1)}
    pointerEvents={interactive?'auto':'none'} {...(interactive?drag.panHandlers:{})}
    style={{width:size,height:size,overflow:'hidden'}}>
    <Animated.Image source={assets[name]()} fadeDuration={0} resizeMode="stretch" onError={()=>setFailed(true)}
      style={[styles.sheet,{width:6*size,height:6*size,transform:[
        {translateX:offset(active,size,true)},{translateY:offset(active,size,false)}]}]}/>
  </View>;
}
const styles=StyleSheet.create({sheet:{position:'absolute',left:0,top:0}});
