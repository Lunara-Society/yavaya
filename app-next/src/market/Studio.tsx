import { useEventListener } from 'expo';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { S } from '../strings';
import type { Performance } from './idle';
import { palmProgress } from './performance';
import { Reflection,type Mirror } from './Reflection';
import { Snatch } from './Visitor';
import { Jewel } from './Contact';
import { PalmDial, Pulse } from './PalmEffects';
import { WorldModel } from './World';
import { Miniature } from './Light';
import { showcases } from './showcase';
import { isWorld, worldOpacity } from './aurora';

const palm=require('../../assets/districts/genesis/palma.mp4');
const empty=require('../../assets/districts/nocturna/consulta-libre.mp4');
type Take=Performance|'check';
const takes:Record<Take,number>={
  hola:require('../../assets/districts/eco/hola.mp4'),
  gracias:require('../../assets/districts/eco/gracias.mp4'),
  buenas:require('../../assets/districts/eco/buenas.mp4'),
  aqui:require('../../assets/districts/eco/aqui.mp4'),
  hombro:require('../../assets/districts/vida/hombro.mp4'),
  temporal:require('../../assets/districts/vida/temporal.mp4'),
  fuga:require('../../assets/districts/vida/fuga.mp4'),
  foto:require('../../assets/districts/vida/foto.mp4'),
  noche:require('../../assets/districts/vida/noche.mp4'),
  luz:require('../../assets/districts/vida/luz.mp4'),
  vaho:require('../../assets/districts/eco/vaho.mp4'),
  bota:require('../../assets/districts/eco/bota.mp4'),
  hurto:require('../../assets/districts/aurora/mundo.mp4'),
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

const clips:Record<Take,string>={
  hombro:'hombro',temporal:'temporal',fuga:'fuga',foto:'foto',noche:'noche',luz:'luz',
  hola:'hola',gracias:'gracias',buenas:'buenas',aqui:'aqui',vaho:'vaho',bota:'bota',hurto:'mundo',check:'consulta',seat:'sillon',butterfly:'mariposa',
  orbit:'orbita',rain:'lluvia',bond:'vinculo',heart:'cristal',thanks:'latido',stars:'estrellas',breeze:'brisa',
  eclipse:'eclipse',quill:'pluma',world:'mundo',guardian:'guardian',welcome:'saludo',smile:'sonrisa',
  listen:'escucha',explain:'explica',rest:'calma',attention:'atencion',reach:'mirador-reach',touch:'touch',spark:'palma',clock:'palma',jewel:'palma',
};

// One short take inside the existing performer bounds. No navigation, new
// backdrop, extra touch target, haptic or live microphone.
export function Moment({cue,width,sound,done,selected,reflect,paused}:{
  cue:Take;paused:boolean;reflect:boolean;width:number;sound:boolean;done:(cue:Take)=>void;selected:number|null;
}){
  const key=showcases[selected??0]?.key??'mercado';
  const world=isWorld(key)?key:'mercado';
  const [painted,show]=useState(false);
  const mirror=useRef<Mirror>(null);
  const seconds=useRef(new Animated.Value(0)).current;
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
    v.timeUpdateEventInterval=takes[cue]===palm||cue==='world'||cue==='hurto'?.033:reflect?.12:0;
  });
  useEventListener(player,'timeUpdate',({currentTime})=>{
    if(!Number.isFinite(currentTime))return;
    mirror.current?.time(currentTime);
    if(cue==='hurto')seconds.setValue(currentTime);
    if(takes[cue]===palm)p.setValue(palmProgress(currentTime));
    if(cue==='world'||cue==='hurto'){
      p.setValue(worldOpacity(currentTime));
      spin.setValue(Math.min(35.999,Math.max(0,(currentTime-1.64)*10.38)));
    }
  });
  useEventListener(player,'playToEnd',finish);
  useEventListener(player,'statusChange',({status})=>{if(status==='error')finish();});
  useLayoutEffect(()=>{
    finished.current=false;
    if(player.status==='error'){finish();return;}
    player.muted=paused||!sound;
    if(paused)player.pause();else player.play();
    return ()=>{finished.current=true;player.muted=true;player.pause();};
  },[player,sound,finish,paused]);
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
      {reflect&&painted&&<Reflection ref={mirror} layer="escena" clip={source===empty?'consulta-libre':clips[cue]}
        width={width} top={height*.936}/>}
      {painted&&cue==='hurto'&&<Snatch clock={seconds} width={width} sound={sound}/>}
      {painted&&(cue==='world'||cue==='hurto')&&<Animated.View style={{position:'absolute',width:diameter,height:diameter,
        left:width*.826-diameter/2,top:height*.263-diameter/2,opacity:p,
        transform:[{translateX:seconds.interpolate({inputRange:[0,2.53,3.16,3.71,4.42],outputRange:[0,0,-.19*width,-.115*width,0],extrapolate:'clamp'})},
          {translateY:seconds.interpolate({inputRange:[0,2.53,3.16,3.71,4.42],outputRange:[0,0,-.244*width,-.259*width,0],extrapolate:'clamp'})},
          {scale:p.interpolate({inputRange:[0,1],outputRange:[.16,1]})}]}}>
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
    <Text maxFontSizeMultiplier={1.15} style={{textAlign:'center',color:'#E9D6B5',marginTop:3,fontSize:13}}>
      Tocá dos veces para responder
    </Text>
  </Animated.View>;
}
