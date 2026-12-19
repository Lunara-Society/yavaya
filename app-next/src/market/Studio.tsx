import type { ComponentRef } from 'react';
import { useEventListener } from 'expo';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useCallback, useEffect, useLayoutEffect, useReducer, useRef, useState } from 'react';
import { Animated, Image, Platform, Vibration, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { S } from '../strings';
import { cues, palmProgress, sequence, type Cue } from './performance';
import { Jewel } from './Contact';
import { PalmDial, Pulse, TapResponse } from './PalmEffects';
import { Floor } from './Floor';
import { WorldModel } from './World';
import { Miniature } from './Light';
import { showcases } from './showcase';
import { cueHit, isWorld, nextWorld, secretAt, worldOpacity, type World } from './aurora';

const palm=require('../../assets/districts/genesis/palma.mp4');
const takes:Record<Cue,number>={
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
const ready=require('../../assets/districts/nexus/ready.jpg');

export function FocusSwitch({close=false,press}:{close?:boolean;press:()=>void}) {
  return <Pressable onPress={press} accessibilityLabel={close?S.studioClose:S.studioOpen}
    accessibilityRole="button" style={({pressed})=>[s.button,{opacity:pressed ? .58 : 1}]}>
    <View style={[s.lens,close&&s.active]}>
      {close?<Text style={s.gold}>{S.close}</Text>:<><View style={s.head}/><View style={s.shoulders}/></>}
    </View>
  </Pressable>;
}

function Performance({cue,play,sound,reduced,done,fail,world}:{
  world:World;
  cue:Cue;play:boolean;sound:boolean;reduced:boolean;done:()=>void;fail:()=>void;
}) {
  const [box,size]=useState({width:0,height:0});
  const [painted,show]=useState(false);
  const p=useRef(new Animated.Value(0)).current;
  const spin=useRef(new Animated.Value(0)).current;
  const hit=useRef(false);
  const player=useVideoPlayer(takes[cue],v=>{
    v.loop=false;v.muted=true;v.audioMixingMode='mixWithOthers';
    if(takes[cue]===palm||cue==='world')v.timeUpdateEventInterval=.033;
    else if(cue==='bond'||cue==='heart'||cue==='thanks')v.timeUpdateEventInterval=.08;
  });
  useEventListener(player,'timeUpdate',({currentTime})=>{
    if(!Number.isFinite(currentTime)||!play)return;
    if(takes[cue]===palm)p.setValue(palmProgress(currentTime));
    if(cue==='world'){
      const beat=worldOpacity(currentTime);
      p.setValue(beat);
      spin.setValue(reduced?0:Math.min(35.999,Math.max(0,(currentTime-1.64)*10.38)));
    }
    if(!hit.current&&cueHit(cue,currentTime)){
      hit.current=true;
      if(sound&&!reduced&&Platform.OS==='android')Vibration.vibrate(9);
    }
  });
  useEventListener(player,'playToEnd',done);
  useEventListener(player,'statusChange',({status})=>{if(status==='error')fail();});
  useLayoutEffect(()=>{
    if(player.status==='error'){fail();return;}
    player.muted=!sound||!play;
    if(play)player.play();else player.pause();
  },[player,sound,play,fail]);
  useLayoutEffect(()=>()=>{player.muted=true;player.pause();},[player]);
  useEffect(()=>{
    if(painted||!play)return;
    const timer=setTimeout(fail,5500);
    return ()=>clearTimeout(timer);
  },[painted,play,fail]);
  const width=Math.min(box.width,box.height*9/16),height=width*16/9;
  const diameter=width*.32;
  return <View style={s.stage} pointerEvents="none" onLayout={e=>size(e.nativeEvent.layout)}>
    {width>0&&<View style={{width,height}}>
      <VideoView player={player} onFirstFrameRender={()=>show(true)} contentFit="contain" surfaceType="textureView"
        nativeControls={false} style={StyleSheet.absoluteFill}/>
      {!painted&&<Image source={ready} resizeMode="contain" fadeDuration={0} style={s.cover}/>}
      {painted&&cue==='world'&&<Animated.View style={{position:'absolute',width:diameter,height:diameter,
        left:width*.826-diameter/2,top:height*.263-diameter/2,opacity:p,
        transform:[{scale:p.interpolate({inputRange:[0,1],outputRange:[.16,1]})}]}}>
        <WorldModel key={world} name={world} size={diameter} live={false} clock={spin}
          fallback={<Miniature id={showcases.findIndex(x=>x.key===world)} size={diameter}/>}/>
      </Animated.View>}
      <Floor width={width} id={null} beat={0} active={painted} live={play&&!reduced} amber={cue==='guardian'||cue==='bond'||cue==='world'||cue==='heart'||takes[cue]===palm}/>
      {painted&&takes[cue]===palm&&<View style={{position:'absolute',width:diameter,height:diameter,
        left:width*.83-diameter/2,top:height*.268-diameter/2}}>
        {cue==='jewel'&&<Jewel size={diameter} time={p}/>}
        {cue==='clock'&&<PalmDial size={diameter} time={p}/>}
        {cue==='spark'&&<Pulse size={diameter} time={p} tint="#FFE3A5"/>}
      </View>}
    </View>}
  </View>;
}

export function Studio({active,sound,toggle,reduced,exit,selected}:{
  selected:number|null;
  active:boolean;sound:boolean;toggle:()=>void;reduced:boolean;exit:()=>void;
}) {
  const [state,send]=useReducer(sequence,{cue:'bond',take:0,paused:reduced,auto:!reduced});
  const [world,select]=useState<World>(()=>{
    const key=showcases[selected??0]?.key??'mercado';
    return isWorld(key)?key:'mercado';
  });
  const surprise=useRef(0);
  const [tap,flash]=useState<{x:number;y:number;id:number}|null>(null);
  const [hud,controls]=useState(reduced);
  const [ended,finish]=useState(-1);
  const [failed,error]=useState(-1);
  const {paused,auto,cue,take}=state;
  const complete=ended===take,broken=failed===take;
  const stopped=paused||complete||broken;
  const strip=useRef<ComponentRef<typeof ScrollView>>(null);
  const offsets=useRef<Partial<Record<Cue,number>>>({});
  const visible=hud||stopped;
  useEffect(()=>{
    if(!hud||stopped||!active||reduced)return;
    const timer=setTimeout(()=>controls(false),4200);
    return ()=>clearTimeout(timer);
  },[hud,stopped,take,active,reduced]);
  const secret=()=>{
    const next=secretAt(surprise.current++);
    send({type:'select',cue:cue===next?secretAt(surprise.current++):next});
    controls(reduced);
  };
  const changeWorld=()=>{
    select(v=>nextWorld(v));
    send({type:'select',cue:'world'});
  };
  useEffect(()=>{strip.current?.scrollTo({x:Math.max(0,(offsets.current[cue]??0)-18),animated:!reduced});},[cue,reduced,visible]);
  const retry=()=>send({type:'retry'});
  const play=()=>complete||broken?retry():send({type:'pause'});
  const onFail=useCallback(()=>error(take),[take]);
  const label=broken?S.shopRetry:complete?S.marketReplay:paused?S.marketStart:S.marketPause;
  return <View style={s.root} accessibilityViewIsModal>
    <Pressable style={s.stage} onPress={e=>{
      if(!reduced&&active&&!stopped){
        const {locationX:x,locationY:y}=e.nativeEvent;
        flash({x,y,id:Date.now()});
      }
      controls(v=>!v);
    }} onLongPress={secret} delayLongPress={650} accessibilityRole="button"
      accessibilityLabel={S.studioControls} accessibilityHint={S.studioHint}
      accessibilityActions={[{name:'surprise',label:S.studioSurprise}]}
      onAccessibilityAction={e=>{if(e.nativeEvent.actionName==='surprise')secret();}}>
      <Performance key={take} world={world} cue={cue} play={active&&!stopped} reduced={reduced} sound={sound}
        fail={onFail} done={()=>{finish(take);send({type:'end',take});}}/>
      {tap&&!reduced&&active&&!stopped&&<View key={tap.id} pointerEvents="none"
        style={{position:'absolute',left:tap.x-44,top:tap.y-44,width:88,height:88}}>
        <TapResponse size={88} tint="#F8CC85" tactile={sound&&cue==='heart'}/>
      </View>}
    </Pressable>
    {visible&&<View pointerEvents="box-none" style={s.top}>
      {visible&&<Pressable style={s.button} onPress={toggle} accessibilityLabel={sound?S.soundOff:S.soundOn}
        accessibilityRole="switch" accessibilityState={{checked:sound}}>
        <Text style={sound?s.gold:s.dim}>{sound?'♫':'×'}</Text></Pressable>}
      {visible&&<Text style={s.brand}>{S.studio}</Text>}
      {cue==='world'&&<Pressable accessibilityRole="button" accessibilityLabel={S.studioWorld}
        onPress={changeWorld} style={s.button}><Text style={s.gold}>⟳</Text></Pressable>}
      <FocusSwitch close press={exit}/>
    </View>}
    <View style={[s.footer,!visible&&{opacity:0}]} pointerEvents={visible?'auto':'none'}
      accessibilityElementsHidden={!visible} importantForAccessibility={visible?'auto':'no-hide-descendants'}>
      <View style={s.transport}>
        <Pressable accessibilityRole="button" style={s.button} onPress={play} accessibilityLabel={label}>
          <Text style={s.gold}>{complete?'↻':stopped?'▷':'Ⅱ'}</Text></Pressable>
        <Text style={s.now} numberOfLines={1} adjustsFontSizeToFit>{broken?S.shopRetry:cue==='world'?(showcases.find(x=>x.key===world)?.title??S.studioCues.world):S.studioCues[cue]}</Text>
        <Pressable style={s.button} accessibilityRole="button" accessibilityLabel={S.studioNext}
          onPress={()=>send({type:'next'})}><Text style={s.gold}>›│</Text></Pressable>
        <Pressable style={[s.auto,auto&&s.active]} accessibilityRole="switch" accessibilityState={{checked:auto}}
          onPress={()=>{send({type:'auto'});if(complete||broken)retry();}}>
          <Text style={auto?s.gold:s.dim}>{S.studioAuto}</Text></Pressable>
      </View>
      <ScrollView ref={strip} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.strip}>
        {cues.map(c=><Pressable key={c} accessibilityRole="button" accessibilityState={{selected:c===cue}}
          onLayout={e=>{offsets.current[c]=e.nativeEvent.layout.x;}}
          onPress={()=>{if(c==='world'&&cue==='world'&&!complete)changeWorld();else send({type:'select',cue:c}); controls(true);}}
          style={[s.choice,c===cue&&s.selected]}><Text style={c===cue?s.gold:s.dim}>{S.studioCues[c]}</Text></Pressable>)}
      </ScrollView>
    </View>
  </View>;
}
const s=StyleSheet.create({
  root:{paddingTop:24,position:'absolute',top:0,bottom:0,left:0,right:0,zIndex:21,backgroundColor:'#000'},
  stage:{flex:1,alignItems:'center',justifyContent:'center',width:'100%',overflow:'hidden'},
  cover:{position:'absolute',top:0,left:0,width:'100%',height:'100%'},
  top:{position:'absolute',left:10,right:10,top:2,flexDirection:'row',alignItems:'center',justifyContent:'flex-end'},
  button:{width:48,height:48,alignItems:'center',justifyContent:'center'},
  lens:{width:30,height:30,borderColor:'#AB905E',borderRadius:11,borderWidth:1,backgroundColor:'#100F0DD9',alignItems:'center',justifyContent:'center'},
  head:{width:7,height:7,borderRadius:4,backgroundColor:'#F4D698'},
  shoulders:{width:13,height:6,borderTopLeftRadius:7,borderTopRightRadius:7,backgroundColor:'#E1B26D',marginTop:2},
  brand:{flex:1,textAlign:'center',fontFamily:'serif',fontSize:16,letterSpacing:5,color:'#E7C991'},
  footer:{paddingBottom:6,paddingTop:2,backgroundColor:'#050607',borderTopWidth:StyleSheet.hairlineWidth,borderColor:'#39322B'},
  transport:{flexDirection:'row',alignItems:'center',paddingHorizontal:12},
  now:{flex:1,color:'#EEE7D8',fontSize:16,letterSpacing:.35,marginLeft:4},
  auto:{paddingHorizontal:12,minHeight:44,justifyContent:'center',borderRadius:20},
  active:{backgroundColor:'#251D12'},
  dim:{color:'#AFAFAF',fontSize:14},
  gold:{color:'#FFDA98',fontSize:14},
  strip:{paddingHorizontal:12,gap:4},
  choice:{minHeight:44,justifyContent:'center',paddingHorizontal:14,borderRadius:22,borderWidth:1,borderColor:'transparent'},
  selected:{borderColor:'#695332',backgroundColor:'#16130F'},
});
