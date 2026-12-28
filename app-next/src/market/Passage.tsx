import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Screen } from '../roxi/driver';
import { arrivalTimes, headerPath } from './home';

type Origin = {x:number; y:number};
const arrivals = new WeakMap<Screen, Origin>();

// Attach only to the actual destination object. Never decorate a voice
// command, deep link or a later Back that happens to have the same URL.
export function fromPalm(destination:Screen, point:Origin) {
  arrivals.set(destination, point);
}

export function Passage({screen}:{screen:Screen}) {
  const [origin] = useState(()=>arrivals.get(screen));
  const [finished,finish] = useState(false);
  const {width}=useWindowDimensions();
  const {top}=useSafeAreaInsets();
  const clock=useRef(new Animated.Value(0)).current;
  useEffect(()=>{
    if (!origin) return;
    arrivals.delete(screen);
    const motion=Animated.timing(clock,{toValue:360,duration:360,easing:Easing.linear,useNativeDriver:true});
    motion.start(result=>{if(result.finished) finish(true);});
    return ()=>motion.stop();
  },[clock,origin,screen]);
  if(!origin || finished) return null;
  const path=headerPath(origin.x,origin.y,width,top);
  const at=(outputRange:number[])=>clock.interpolate({inputRange:[...arrivalTimes],outputRange});
  return <Animated.View pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants"
    style={[styles.line,{opacity:at([.46,1,.90,0]),transform:[
      {translateX:at(path.x)},{translateY:at(path.y)},{scaleX:at([.7,1.2,width/94,width/60])},
      {scaleY:at([1,1.7,.9,.45])},
    ]}]} />;
}

const styles=StyleSheet.create({
  line:{position:'absolute',top:-1,left:-28,width:56,height:2,borderRadius:2,zIndex:40,
    backgroundColor:'#FFEAC2',backgroundImage:'linear-gradient(90deg, #352309 0%, #FFCD70 22%, #FFFFF2 50%, #FFCD70 78%, #352309 100%)',
    boxShadow:'0 0 9px rgba(255,192,95,.84)'},
});
