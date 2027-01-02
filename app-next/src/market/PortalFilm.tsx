import {useEventListener} from 'expo';
import {VideoView,useVideoPlayer,type VideoSource,type VideoPlayer} from 'expo-video';
import {useLayoutEffect,type RefObject} from 'react';
import {StyleSheet} from 'react-native';

// Local wall previews can warm behind the opening. Palm films are always silent.
export function PortalFilm({asset,ready,failed,paused=false,audible=false,start=0,clock,display}:{
  display?:RefObject<VideoPlayer|null>;clock?:(time:number,duration:number)=>void;asset:VideoSource;audible?:boolean;start?:number;paused?:boolean;ready:()=>void;failed:()=>void}){
  const player=useVideoPlayer(asset,p=>{
    p.muted=true;
    p.loop=true;
    if(clock)p.timeUpdateEventInterval=.10;
    if (start>0) p.currentTime=start;
    p.audioMixingMode='mixWithOthers';
  });
  useLayoutEffect(()=>{
    if (!display) return;
    return ()=>{if(display.current===player)display.current=null;};
  },[player,display]);
  useEventListener(player,'timeUpdate',({currentTime})=>clock?.(currentTime,player.duration));
  useEventListener(player,'statusChange',({status})=>{if(status==='error')failed();});
  useLayoutEffect(()=>{
    if(player.status==='error'){failed();return;}
    if(paused)player.pause();else player.play();
  },[player,failed,paused]);
  useLayoutEffect(()=>{
    player.muted=paused||!audible;
    player.audioMixingMode=audible?'auto':'mixWithOthers';
  },[player,paused,audible]);
  useLayoutEffect(()=>()=>{player.muted=true;player.pause();},[player]);
  return <VideoView style={StyleSheet.absoluteFill} player={player} surfaceType="textureView"
    contentFit="contain" nativeControls={false} onFirstFrameRender={()=>{if(display)display.current=player;ready();}}/>;
}
