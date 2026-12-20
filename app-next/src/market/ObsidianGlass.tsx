import {useEffect,useRef} from 'react';
import {Animated,Easing} from 'react-native';
import {Frames} from './Contact';
import type {glassBox} from './glass';

export type Pane=ReturnType<typeof glassBox>;
type Props={box:Pane;closing?:boolean;delay?:number;quick?:boolean;finish?:()=>void};
const glass=require('../../assets/districts/vida/cristal.webp');

// The first row belongs to the floating glass, the last to the contact
// ellipse. Scale about the cell centre so the footprint lands at floor.
export function ObsidianGlass({box,closing=false,delay=0,quick=false,finish}:Props){
  const time=useRef(new Animated.Value(closing?0:1)).current;
  useEffect(()=>{
    time.setValue(closing?0:1);
    const motion=Animated.timing(time,{toValue:closing?1:0,duration:quick?590:1060,
      delay,easing:Easing.linear,useNativeDriver:true,isInteraction:false});
    motion.start(({finished})=>{if(finished)finish?.();});
    return ()=>motion.stop();
  },[time,delay,quick,closing,finish]);
  const size=box.width*256/194;
  const height=(box.floor-box.top)*320/250;
  if(size<1||height<1)return null;
  return <Animated.View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
    style={{position:'absolute',zIndex:8,left:box.left+(box.width-size)/2,
      top:box.top+(160-28)*height/320-size/2,width:size,height:size,
      transform:[{scaleY:height/size}],opacity:time.interpolate({
        inputRange:[0,.12,.38,.72,1],outputRange:[0,closing?.85:.42,1,.94,0],extrapolate:'clamp'})}}>
    <Frames side={6} size={size} time={time} source={glass}/>
  </Animated.View>;
}
