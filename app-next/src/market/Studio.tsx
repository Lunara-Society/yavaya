import { useEventListener } from 'expo';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { S } from '../strings';
import { palmProgress, type Cue } from './performance';
import { Jewel } from './Contact';
import { PalmDial, Pulse } from './PalmEffects';
import { WorldModel } from './World';
import { Miniature } from './Light';
import { showcases } from './showcase';
import { isWorld, worldOpacity } from './aurora';

const palm=require('../../assets/districts/genesis/palma.mp4');
const empty=require('../../assets/districts/nocturna/consulta-libre.mp4');
type Take=Cue|'check';
const takes:Record<Take,number>={
  check:require('../../assets/districts/nocturna/consulta.mp4'),
  seat:require('../../assets/districts/nocturna/sillon.mp4'),
  butterfly:require('../../assets/districts/nocturna/mariposa.mp4'),
  orbit:require('../../assets/districts/nocturna/orbita.mp4'),
  rain:require('../../assets/districts/nocturna/lluvia.mp4'),
  bond:require('../../assets/districts/aurora/vinculo.mp4'),
  heart:require('../../assets/districts/aurora/cristal.mp4'),
  thanks:require('../../assets/districts/aurora/latido.mp4'),
  stars:require('../../assets/districts/aurora/estrellas.mp4'),
  breeze:require('../../assets/districts/aurora/brisa.mp4'),
  eclipse:require('../../assets/districts/aurora/eclipse.mp4'),
  quill:require('../../assets/districts/aurora/pluma.mp4'),
  world:require('../../assets/districts/aurora/mundo.mp4'),
  guardian:require('../../assets/districts/genesis/guardian.mp4'),
  welcome:require('../../assets/districts/genesis/saludo.mp4'),
  smile:require('../../assets/districts/genesis/sonrisa.mp4'),
  listen:require('../../assets/districts/genesis/escucha.mp4'),
  explain:require('../../assets/districts/genesis/explica.mp4'),
  rest:require('../../assets/districts/genesis/calma.mp4'),
  attention:require('../../assets/districts/genesis/atencion.mp4'),
  reach:require('../../assets/districts/nexus/mirador-reach.mp4'),
  touch:require('../../assets/districts/nexus/touch.mp4'),
  clock:palm,jewel:palm,spark:palm,
};

// One short take inside the existing performer bounds. No navigation, new
// backdrop, extra touch target, haptic or live microphone.
export function Moment({cue,width,sound,done,selected}:{
  cue:Take;width:number;sound:boolean;done:(cue:Take)=>void;selected:number|null;
}){
  const key=showcases[selected??0]?.key??'mercado';
  const world=isWorld(key)?key:'mercado';
  const [painted,show]=useState(false);
  const finished=useRef(false);
  const finish=useCallback(()=>{
    if(finished.current)return;
    finished.current=true;
    done(cue);
  },[cue,done]);
  const p=useRef(new Animated.Value(0)).current;
  const spin=useRef(new Animated.Value(0)).current;
  const alpha=useRef(new Animated.Value(0)).current;
  const source=cue==='check' && selected===null ? empty : takes[cue];
  const player=useVideoPlayer(source,v=>{
    v.loop=false;v.muted=true;v.audioMixingMode='mixWithOthers';
    if(takes[cue]===palm||cue==='world')v.timeUpdateEventInterval=.033;
  });
  useEventListener(player,'timeUpdate',({currentTime})=>{
    if(!Number.isFinite(currentTime))return;
    if(takes[cue]===palm)p.setValue(palmProgress(currentTime));
    if(cue==='world'){
      p.setValue(worldOpacity(currentTime));
      spin.setValue(Math.min(35.999,Math.max(0,(currentTime-1.64)*10.38)));
    }
  });
  useEventListener(player,'playToEnd',finish);
  useEventListener(player,'statusChange',({status})=>{if(status==='error')finish();});
  useLayoutEffect(()=>{
    finished.current=false;
    if(player.status==='error'){finish();return;}
    player.muted=!sound;
    player.play();
    return ()=>{finished.current=true;player.muted=true;player.pause();};
  },[player,sound,finish]);
  useEffect(()=>{
    // Handle a decoder that opens but never paints, or stalls after a frame.
    const timer=setTimeout(finish,painted?13500:2500);
    return ()=>clearTimeout(timer);
  },[painted,finish]);
  useEffect(()=>{
    if(!painted)return;
    const fade=Animated.timing(alpha,{toValue:1,duration:140,useNativeDriver:true});
    fade.start();
    return ()=>fade.stop();
  },[painted,alpha]);
  const diameter=width*.32,height=width*16/9;
  return <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill,{backgroundColor:'#000',opacity:alpha}]}>
      <VideoView player={player} onFirstFrameRender={()=>show(true)} contentFit="contain" surfaceType="textureView"
        nativeControls={false} style={StyleSheet.absoluteFill}/>
      {painted&&cue==='world'&&<Animated.View style={{position:'absolute',width:diameter,height:diameter,
        left:width*.826-diameter/2,top:height*.263-diameter/2,opacity:p,
        transform:[{scale:p.interpolate({inputRange:[0,1],outputRange:[.16,1]})}]}}>
        <WorldModel key={world} name={world} size={diameter} live={false} clock={spin}
          fallback={<Miniature id={showcases.findIndex(x=>x.key===world)} size={diameter}/>}/>
      </Animated.View>}
      {painted&&takes[cue]===palm&&<View style={{position:'absolute',width:diameter,height:diameter,
        left:width*.83-diameter/2,top:height*.268-diameter/2}}>
        {cue==='jewel'&&<Jewel size={diameter} time={p}/>}
        {cue==='clock'&&<PalmDial size={diameter} time={p}/>}
        {cue==='spark'&&<Pulse size={diameter} time={p} tint="#FFE3A5"/>}
      </View>}
  </Animated.View>;
}

export function CheckIn() {
  const light=useRef(new Animated.Value(0)).current;
  useEffect(()=>{
    const cue=Animated.sequence([
      Animated.timing(light,{toValue:1,duration:235,useNativeDriver:true}),
      Animated.delay(2920),
      Animated.timing(light,{toValue:0,duration:365,useNativeDriver:true}),
    ]);
    cue.start();
    return ()=>cue.stop();
  },[light]);
  return <Animated.View pointerEvents="none" style={{position:'absolute',alignSelf:'center',bottom:'1.3%',opacity:light}}>
    <Text maxFontSizeMultiplier={1.28} style={{textAlign:'center',color:'#FFE6BD',fontFamily:'serif',
      fontSize:18,letterSpacing:.4,backgroundColor:'rgba(5,5,6,.88)',paddingHorizontal:17,paddingVertical:8,
      borderRadius:18,borderColor:'rgba(245,207,153,.29)',borderWidth:StyleSheet.hairlineWidth}}>{S.roxiCheck}</Text>
  </Animated.View>;
}
