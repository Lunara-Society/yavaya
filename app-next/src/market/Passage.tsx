import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ROOMS } from '../hub/rooms';
import type { Screen } from '../roxi/driver';
import { arrivalTimes, headerPath } from './home';
import { districtId, finishFor } from './interiors';
import { Sculpture } from './Sculpture';

type Origin = {x:number; y:number};
const arrivals = new WeakMap<Screen, Origin>();

// Attach only to the actual destination object. Never decorate a voice
// command, deep link or a later Back that happens to have the same URL.
export function fromPalm(destination:Screen, point:Origin) {
  if (destination.kind === 'hub' && (destination.district === 'santuario' || ROOMS[destination.district]?.stage === 'empty')) return;
  arrivals.set(destination, point);
}

export function Passage({screen}:{screen:Screen}) {
  const origin = useRef(arrivals.get(screen)).current;
  const first = useRef(screen).current;
  const [finished,finish] = useState(false);
  const {width}=useWindowDimensions();
  const {top}=useSafeAreaInsets();
  const clock=useRef(new Animated.Value(0)).current;
  useEffect(()=>{
    if (!origin) return;
    arrivals.delete(first);
    const motion=Animated.timing(clock,{toValue:360,duration:360,isInteraction:false,easing:Easing.linear,useNativeDriver:true});
    motion.start(result=>{if(result.finished) finish(true);});
    return ()=>motion.stop();
  },[clock,origin,first]);
  if(!origin || finished) return null;
  const path=headerPath(origin.x,origin.y,width,top);
  const at=(outputRange:number[])=>clock.interpolate({inputRange:[...arrivalTimes],outputRange});
  const district=screen.kind==='hub'?screen.district:'mercado';
  const id=districtId(district);
  const {light,edge}=finishFor(district);
  // The same lightweight object the user touched lifts out of the palm.
  // Its base expands to the width of the header. All controls work throughout.
  return <Animated.View pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants"
    style={[styles.traveller,{transform:[{translateX:at(path.x)},{translateY:at(path.y)}]}]}>
    {id>=0 && <Animated.View style={[styles.model,{opacity:at([.85,1,.32,0]),transform:[
      {translateY:at([0,-5,-17,-24])},{scale:at([.68,1.04,1.78,2.12])}]}]}>
      <Sculpture id={id} size={84}/>
    </Animated.View>}
    <Animated.View style={[styles.line,{backgroundColor:edge,
      backgroundImage:'linear-gradient(90deg, transparent 0%, '+edge+' 22%, '+light+' 50%, '+edge+' 78%, transparent 100%)',
      opacity:at([.52,1,.85,0]),transform:[{translateY:at([16,22,2,0])},
        {scaleX:at([.7,1.2,width/94,width/60])},{scaleY:at([1,1.7,.9,.45])}]}]}/>
  </Animated.View>;
}
const styles=StyleSheet.create({
  traveller:{position:'absolute',top:0,left:0,width:1,height:1,zIndex:40,overflow:'visible'},
  model:{position:'absolute',top:-42,left:-42},
  line:{position:'absolute',top:-1,left:-28,width:56,height:2,borderRadius:2},
});
