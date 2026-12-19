import { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet } from 'react-native';
import { colors } from './Light';
const star=require('../../assets/districts/nexus/star.png');

// Angle, rays, spread, length, duration, curvature in district catalogue order.
const openings=[
  [0,11,360,1,855,14],[-90,14,78,1.5,1340,0],[173,9,28,2.5,590,5],[30,6,360,1.3,810,30],
  [90,7,115,1.6,790,-8],[-21,13,45,2.6,640,-19],[30,12,360,.72,1060,44],[-68,10,135,.63,1190,28],
  [45,8,360,1.18,1240,48],[45,4,360,2.15,1150,0],[0,4,360,1.7,825,0],[-90,9,148,1.76,1120,-26],
  [-90,6,57,2.1,730,-2],[-100,13,111,.8,1390,35],[0,16,360,.73,1190,-22],[-27,10,313,1.65,1260,61],
] as const;

export function Bloom({id,width,height,run}:{id:number;width:number;height:number;run:boolean}) {
  const t=useRef(new Animated.Value(0)).current;
  const once=useRef(false);
  const [angle,count,arc,length,duration,bend]=openings[id];
  useEffect(()=>{
    if(!run||once.current)return;
    once.current=true;
    const a=Animated.timing(t,{toValue:1,duration,easing:Easing.out(Easing.quad),useNativeDriver:true});
    a.start();
    return ()=>{a.stop();t.setValue(1);};
  },[run,t,duration]);
  if(!run||!width)return null;
  const size=Math.min(width,height);
  return <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill,{overflow:'hidden',
    opacity:t.interpolate({inputRange:[0,.17,.63,1],outputRange:[0,.81,.55,0]})}]}>
    {Array.from({length:count},(_,k)=>{
      const radians=(angle+arc*(k/count-.5))*Math.PI/180;
      const radius=size*(.51+.15*(k%4));
      const pos=(fn:(theta:number)=>number)=>t.interpolate({inputRange:[0,.52,1],
        outputRange:[.07,.52,1].map((r,j)=>radius*r*fn(radians+bend*(j-1)*Math.PI/180))});
      const span=length*size*.21;
      return <Animated.Image key={k} source={star} fadeDuration={0} resizeMode="stretch"
        style={{position:'absolute',width:span,height:k%3===0?6:2.5,top:height*.5,left:(width-span)*.5,
          tintColor:k%4===0?'#FFE8BF':colors[id],transform:[{translateX:pos(Math.cos)},{translateY:pos(Math.sin)},
            {rotate:radians+'rad'}]}}/>;
    })}
  </Animated.View>;
}
