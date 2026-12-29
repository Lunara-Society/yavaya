import {useEventListener} from 'expo';
import {VideoView,useVideoPlayer,type VideoSource} from 'expo-video';
import {useLayoutEffect} from 'react';
import {StyleSheet} from 'react-native';

// Mounted only for the visible hero. Release the decoder before a district film starts.
export function PortalFilm({asset,ready,failed,paused=false}:{asset:VideoSource;paused?:boolean;ready:()=>void;failed:()=>void}){
  const player=useVideoPlayer(asset,p=>{
    p.muted=true;
    p.loop=true;
    p.audioMixingMode='mixWithOthers';
  });
  useEventListener(player,'statusChange',({status})=>{if(status==='error')failed();});
  useLayoutEffect(()=>{
    if(player.status==='error'){failed();return;}
    if(paused)player.pause();else player.play();
    return ()=>{player.muted=true;player.pause();};
  },[player,failed,paused]);
  return <VideoView style={StyleSheet.absoluteFill} player={player} surfaceType="textureView"
    contentFit="contain" nativeControls={false} onFirstFrameRender={ready}/>;
}
