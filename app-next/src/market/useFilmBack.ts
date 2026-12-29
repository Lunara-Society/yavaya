import type {VideoPlayer} from 'expo-video';
import {useCallback, useLayoutEffect, useRef, type RefObject} from 'react';
import {handoffMs, outgoingVolume} from './playback';

export type FilmExit = RefObject<null | ((done:()=>void)=>void)>;

// The header and Android Back share a single exit. No delay for a silent,
// finished or paused film. No global player or delayed navigation across pages.
export function useFilmBack(close:()=>void) {
  const exit=useRef<FilmExit['current']>(null);
  const back=useCallback(()=>{
    if (exit.current) exit.current(close);
    else close();
  },[close]);
  return {exit,back};
}

export function useExitFade(player:VideoPlayer,exit?:FilmExit) {
  useLayoutEffect(()=>{
    if (!exit) return;
    let timer:ReturnType<typeof setInterval>|undefined;
    exit.current=done=>{
      if (timer!==undefined) return;
      if (!player.playing || player.muted) {done();return;}
      const start=performance.now();
      const volume=player.volume;
      timer=setInterval(()=>{
        const elapsed=performance.now()-start;
        if (player.playing && !player.muted && elapsed<handoffMs) {
          player.volume=volume*outgoingVolume(elapsed);
          return;
        }
        clearInterval(timer);
        player.muted=true;
        done();
      },16);
    };
    return ()=>{
      exit.current=null;
      clearInterval(timer);
      if (timer!==undefined) {player.muted=true;player.volume=1;}
    };
  },[player,exit]);
}
