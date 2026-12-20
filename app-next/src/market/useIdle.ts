import {useCallback, useEffect, useRef, useState} from 'react';
import {AppState, Platform, type GestureResponderEvent} from 'react-native';
import {quietPeriod, type IdleState} from './idle';
import type {Cue} from './performance';

export function useIdle(eligible:boolean, encounter:number) {
  const [state,update]=useState<IdleState>(null);
  const [clock]=useState(()=>quietPeriod(update));
  const [manual,setManual]=useState(false);
  const focused=useRef(true);
  const touching=useRef(false);
  const seen=useRef(0);
  const reset=useCallback(()=>{
    setManual(false);
    clock.reset(eligible && focused.current && !touching.current);
  },[clock,eligible]);

  useEffect(()=>{
    if(!eligible)touching.current=false;
    reset();
    if(Platform.OS!=='android')return clock.stop;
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
    return ()=>{clock.stop();blur.remove();focus.remove();};
  },[eligible,reset,clock]);

  // The existing Alma gesture and voice command also use the home performer.
  useEffect(()=>{
    if(seen.current===encounter || !eligible || !focused.current)return;
    seen.current=encounter;
    clock.stop();
    setManual(true);
    update('bond');
  },[encounter,clock,eligible]);
  const done=useCallback((cue:Cue|'check')=>{
    // The subtitle has its own 3.6 s slot even if audio is muted or decoding fails.
    if(cue==='check')return;
    if(manual){reset();return;}
    update(value=>value===cue?'quiet':value);
  },[manual,reset]);

  return {
    idle:eligible?state:null,reset,done,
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
