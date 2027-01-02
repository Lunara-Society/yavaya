import {useLayoutEffect,useMemo,useRef} from 'react';
import {Animated,Easing,PanResponder} from 'react-native';
import {dragAngle, nextLeg, type TurnStyle} from './turntable';

// Only the current native leg is in flight. A generation guards late native
// stop callbacks and the brief hold after a drag, including interrupted drags.
export function useTurntable(style:TurnStyle, size:number, live:boolean, initial:number,
  duration:number, wrapDrag=false) {
  const frame=useRef(new Animated.Value(initial)).current;
  const control=useMemo(()=>{
    let current=initial, direction=1, delta=0, generation=0;
    let running=false, grabbing=false, origin:number|null=null;
    let hold:ReturnType<typeof setTimeout>|undefined;
    const halt=()=>{
      clearTimeout(hold);
      generation++;
      frame.stopAnimation();
    };
    function turn() {
      if (!running || grabbing) return;
      const token=generation;
      const leg=nextLeg(style,current,direction,duration);
      frame.setValue(leg.from);
      Animated.timing(frame,{toValue:leg.to,duration:leg.ms, useNativeDriver:true,
        easing:style==='orbit'?Easing.linear:Easing.inOut(Easing.sin), isInteraction:false})
        .start(({finished})=>{
          if (!finished || token!==generation) return;
          current=leg.end;
          direction=leg.direction;
          turn();
        });
    }
    const resume=()=>{
      grabbing=false;
      if (running) {
        clearTimeout(hold);
        hold=setTimeout(turn,600);
      }
    };
    const move=()=>{
      if (origin===null) return;
      current=dragAngle(style,origin,delta,size,wrapDrag);
      direction=delta<0?-1:1;
      frame.setValue(current);
    };
    const responder=PanResponder.create({
      onMoveShouldSetPanResponder:(_,g)=>Math.abs(g.dx)>5 && Math.abs(g.dx)>Math.abs(g.dy),
      onPanResponderGrant:()=>{
        halt();
        grabbing=true;
        delta=0;origin=null;
        const token=generation;
        frame.stopAnimation(n=>{
          if(token!==generation)return;
          origin=n;move();
        });
      },
      onPanResponderMove:(_,g)=>{delta=g.dx;move();},
      onPanResponderRelease:resume,
      onPanResponderTerminate:resume,
    });
    function step(dir:number) {
      halt();
      const token=generation;
      frame.stopAnimation(value=>{
        if(token!==generation)return;
        current=dragAngle(style,value,dir*size/12,size,true);
        frame.setValue(current);
        resume();
      });
    }
    return {responder,step,start(enabled:boolean) {
      running=enabled;
      if (enabled) {
        const token=generation;
        frame.stopAnimation(value=>{
          if(token!==generation)return;
          current=value;
          turn();
        });
      }
      return ()=>{running=false;grabbing=false;halt();};
    }};
  },[style,size,initial,duration,wrapDrag,frame]);
  useLayoutEffect(()=>control.start(live),[live,control]);
  return {frame,drag:control.responder,step:control.step};
}
