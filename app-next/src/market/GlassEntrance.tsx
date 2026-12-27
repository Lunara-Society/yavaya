import { useEventListener } from 'expo';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import A, { Easing, interpolate, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { glassBox, reachOpacity } from './glass';

const take = require('../../assets/districts/nexus/mirador-reach.mp4');
const star = require('../../assets/districts/nexus/star.png');
type Box = ReturnType<typeof glassBox>;
type Frame = SharedValue<number>;

/** The opening animation uses the decoded performance clock, never the time since mount. */
export type Reach = {frame: Frame; finish: () => void};
export function Hand({width,height,sound,frame,finish}: Reach & {
  width: number; height: number; sound: boolean;
}) {
  const player = useVideoPlayer(take,p => {
    p.muted = !sound;
    p.audioMixingMode = 'mixWithOthers';
    p.timeUpdateEventInterval = .022;
    p.loop = false;
  });
  const [painted,paint] = useState(false);
  const previous = useRef(0);
  const ended = useRef(false);
  const end = useCallback(() => {
    if (ended.current) return;
    ended.current = true;
    frame.value = withTiming(139,{duration:160});
    finish();
  },[finish,frame]);
  useEventListener(player,'timeUpdate',({currentTime}) => {
    const next = currentTime * 60;
    if (ended.current || !painted || !Number.isFinite(next) || next < previous.current) return;
    previous.current = next;
    frame.value = withTiming(Math.min(139,next+1),{duration:22,easing:Easing.linear});
  });
  useEventListener(player,'playToEnd',end);
  useEventListener(player,'statusChange',({status}) => { if (status === 'error') end(); });
  useLayoutEffect(() => {
    ended.current = false;
    return () => { ended.current = true; player.muted = true; player.pause(); };
  }, [player]);
  useEffect(() => {player.muted = !sound;},[player,sound]);
  useEffect(() => {
    if (player.status === 'error') { end(); return; }
    player.play();
    const timeout = setTimeout(end,4300);
    return () => clearTimeout(timeout);
  },[end,player]);
  // Clip only the side reaching towards the pane. Both video plates now sit
  // below the same floor, reflections, room lights, rim and held miniature.
  const shade = useAnimatedStyle(() => ({opacity:painted ? reachOpacity(frame.value) : 0}));
  return <A.View pointerEvents="none" style={[{position:'absolute',top:0,left:0,
      width:width*.664,height,overflow:'hidden'},shade]}>
    <VideoView player={player} onFirstFrameRender={() => paint(true)} surfaceType="textureView"
      nativeControls={false} contentFit="contain" style={{width,height}} />
  </A.View>;
}

// Right index positions projected from the 60 Hz skeleton. Release before the wrist returns.
export function edge(frame:number,box:Box) {
  'worklet';
  const px = interpolate(frame,[40,45,50,55,60,65,70,75,80,85,90],
    [149.75,141.71,134.02,121.48,105.7,88.54,71.87,57.4,46.67,41.02,40.46],'clamp');
  const index = box.body.left + px / 720 * box.body.plate;
  const settle = interpolate(frame,[89,100,114,129],[0,.36,1.035,1],'clamp');
  return index + (box.left + box.width - index) * settle;
}

function Facet({index,box,frame}: {index:number; box:Box; frame:Frame}) {
  const style = useAnimatedStyle(() => {
    const u = interpolate(frame.value,[47+index*2,87+index*2],[0,1],'clamp');
    const left = index % 2 === 0, upper = index % 4 < 2;
    const span = 5+index*2;
    const right = edge(frame.value,box);
    const trailing = Math.max(box.left,right-box.width*interpolate(frame.value,[41,52,73,92,110],[0,.045,.57,.94,1],'clamp'));
    const x = left ? trailing : right - span;
    const y = upper ? box.top : box.top+box.height-1;
    return {left:x,top:y,width:span,opacity:.8*Math.sin(Math.PI*u),
      transform:[{translateX:(left ? 13 : -10)*(1-u)},{translateY:(upper ? 1 : -1)*(39+index*3)*(1-u)},
        {rotate:((1-u)*(index%3===0 ? -65 : 58))+'deg'}]};
  });
  return <A.View style={[{position:'absolute', height:1, backgroundColor:index%3===0 ? '#FFDC99':'#ADF1FF'},style]} />;
}

export function ContactLight({box,frame}: {box:Box;frame:Frame}) {
  const shine = useAnimatedStyle(() => ({
    left:edge(frame.value,box)-26, top:box.tip-26,
    opacity:interpolate(frame.value,[40,43,55,91,107],[0,1,.38,.68,0],'clamp'),
  }));
  const ray = useAnimatedStyle(() => {
    const u = interpolate(frame.value,[41,55,92],[0,.86,1],'clamp');
    return {left:edge(frame.value,box)-.6, top:box.tip+(box.top-box.tip)*u,
      height:box.height*u, opacity:interpolate(frame.value,[40,44,71,106],[0,1,.6,0],'clamp')};
  });
  return <View pointerEvents="none" style={StyleSheet.absoluteFill}>
    <A.View style={[{position:'absolute',width:1.2,backgroundColor:'#D5F7FF'},ray]} />
    <A.Image source={star} fadeDuration={0} style={[{position:'absolute',width:52,height:52,tintColor:'#FFDD9A'},shine]} />
    {Array.from({length:8},(_,index) => <Facet key={index} {...{frame,box,index}} />)}
  </View>;
}

export function useOpening({active,ready,reduced,quick,performed}: {
  active:boolean;ready:boolean;reduced:boolean;quick:boolean;performed:()=>void;
}) {
  const frame = useSharedValue(0);
  const [phase,setPhase] = useState<'waiting'|'reach'|'short'|'landed'>('waiting');
  const finish = useCallback(() => {
    setPhase('landed');
    performed();
  }, [performed]);
  useEffect(() => {
    if (phase === 'landed') return;
    if (!active || !ready) {
      frame.value = 0;
      if (phase !== 'waiting') setPhase('waiting');
      return;
    }
    if (phase === 'waiting') setPhase(quick || reduced ? 'short' : 'reach');
    if (phase === 'reach' && (quick || reduced)) setPhase('short');
    if (phase !== 'short') return;
    const duration = reduced ? 240 : 630;
    frame.value = reduced ? 0 : 38;
    frame.value = withTiming(139,{duration,easing:Easing.inOut(Easing.quad)});
    const timer = setTimeout(finish,duration);
    return () => clearTimeout(timer);
  },[phase,ready,active,reduced,quick,frame,finish]);
  return {phase,frame,finish};
}
