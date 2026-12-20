import {useCallback, useEffect, useLayoutEffect, useRef, useState} from 'react';
import {AppState, Platform, type GestureResponderEvent} from 'react-native';
import {quietPeriod, type IdleState, type Performance} from './idle';
import type {Cue} from './performance';
import {answer,validTap,type Point} from './echo';

export type Scene=Cue|'check';
export function useIdle(eligible:boolean, encounter:number, scene:Scene, video:boolean) {
  const [state,update]=useState<IdleState>(null);
  const listening=useRef(false);
  const [clock]=useState(()=>quietPeriod(value=>{
    if(value!=='quiet')listening.current=value==='check';
    update(value);
  }));
  const [manual,setManual]=useState(false);
  const [holding,hold]=useState(false);
  const focused=useRef(true);
  const blocked=useRef(video);
  const touching=useRef(false);
  const seen=useRef(0);
  const turn=useRef(0);
  const down=useRef<Point|null>(null);
  const first=useRef<Point|null>(null);
  const expiry=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
  const stop=useCallback(()=>{
    clock.stop();
    clearTimeout(expiry.current);
    down.current=first.current=null;
    listening.current=false;
  },[clock]);
  const reset=useCallback(()=>{
    stop();
    hold(false);setManual(false);
    clock.reset(eligible && !blocked.current && focused.current && !touching.current);
  },[clock,eligible,stop]);

  // An explicit scene can temporarily take the room, even during a film.
  // Ignore the resulting pause until that scene returns control to Mirador.
  useLayoutEffect(()=>{
    if(video===blocked.current)return;
    blocked.current=video;
    if(!manual)reset();
  },[video,manual,reset]);

  useEffect(()=>{
    if(!eligible)touching.current=false;
    reset();
    if(Platform.OS!=='android')return stop;
    const blur=AppState.addEventListener('blur',()=>{
      focused.current=false;
      touching.current=false;
      reset();
    });
    const focus=AppState.addEventListener('focus',()=>{
      if(focused.current)return;
      focused.current=true;
      reset();
    });
    return ()=>{stop();blur.remove();focus.remove();};
  },[eligible,reset,stop]);

  useEffect(()=>{
    if(seen.current===encounter || !eligible || !focused.current)return;
    seen.current=encounter;
    stop();
    hold(false);setManual(true);
    update(scene);
    if(scene==='check'){
      listening.current=true;
      expiry.current=setTimeout(()=>{
        update('quiet');
        expiry.current=setTimeout(reset,2600);
      },3600);
    }
  },[encounter,eligible,scene,stop,reset]);
  const done=useCallback((cue:Performance|'check')=>{
    if(cue==='check')return;
    if(manual){reset();return;}
    update(value=>value===cue?'quiet':value);
  },[manual,reset]);

  // Only the empty stage during her question accepts a reply. The first
  // contact cuts her voice immediately. All other controls stay single tap.
  const point=(e:GestureResponderEvent):Point=>({
    x:e.nativeEvent.locationX??e.nativeEvent.changedTouches[0]?.pageX??NaN,
    y:e.nativeEvent.locationY??e.nativeEvent.changedTouches[0]?.pageY??NaN,
    t:e.nativeEvent.timestamp||e.timeStamp||Date.now(),
  });
  const knock=eligible&&listening.current&&(state==='check'||state==='quiet')?{
    onTouchStart(e:GestureResponderEvent){
      e.stopPropagation();
      if(!focused.current||e.nativeEvent.touches.length!==1||down.current){reset();return;}
      clearTimeout(expiry.current);
      clock.stop();
      down.current=point(e);
      hold(true);
      expiry.current=setTimeout(reset,290);
    },
    onTouchMove(e:GestureResponderEvent){
      e.stopPropagation();
      if(down.current&&!validTap(down.current,point(e)))reset();
    },
    onTouchCancel(e:GestureResponderEvent){e.stopPropagation();reset();},
    onTouchEnd(e:GestureResponderEvent,width:number){
      e.stopPropagation();
      e.preventDefault(); // Avoid a synthetic press on the paused video after accepting a reply.
      const start=down.current,end=point(e);
      if(!start||!validTap(start,end)||!focused.current||e.nativeEvent.touches.length){reset();return;}
      clearTimeout(expiry.current);
      down.current=null;
      if(first.current===null){
        first.current=end;
        expiry.current=setTimeout(reset,440);
        return;
      }
      const reply=answer(first.current,start,width,turn.current);
      if(!reply){reset();return;}
      turn.current++;
      stop();hold(false);setManual(true);update(reply);
    },
  }:null;
  return {
    idle:eligible?state:null,reset,done,knock,holding,
    touches:{
      onTouchStart:()=>{touching.current=true;reset();},
      onTouchEnd:(event:GestureResponderEvent)=>{
        touching.current=event.nativeEvent.touches.length>0;
        reset();
      },
      onTouchCancel:()=>{touching.current=false;reset();},
    },
  };
}
