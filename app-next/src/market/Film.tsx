import { useEventListener } from 'expo';
import { useVideoPlayer, VideoView } from 'expo-video';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Image, Linking, PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '../../../mobile/src/business/auth';
import { sessionToken } from '../../../mobile/src/business/api';
import { SERVER_URL } from '../../../mobile/src/core/env';
import { playable } from '../films/library';
import { driver } from '../roxi/driver';
import { S } from '../strings';
import {cinemaRequest,type Exhibit} from './roomLogic';
import { cues, type Clip, type reelFooter } from './glass';
import { handoffMs, outgoingVolume, screenPlayback } from './playback';
import { report } from './useReel';
import { useExitFade, type FilmExit } from './useFilmBack';
import { Miniature } from './Light';

// Show a local district model immediately. Remote artwork supersedes it on
// load. A network stall after first paint leaves the last video frame intact.
export function FilmCover({poster,district}:{poster:string|null;district:number}){
  const [size,setSize]=useState(0);
  const [ready,show]=useState<string|null>(null);
  return <View pointerEvents="none" onLayout={({nativeEvent:{layout}})=>
    setSize(Math.floor(Math.min(142,layout.width*.65,layout.height*.78)))}
    style={[StyleSheet.absoluteFill,{alignItems:'center',justifyContent:'center',backgroundColor:'#060709'}]}>
    {size>0 && (!poster || ready!==poster) && <Miniature id={district} size={size} palm/>}
    {!!poster && <Image source={{uri:SERVER_URL+poster}} resizeMode="contain" onLoad={()=>show(poster)}
      fadeDuration={0} style={[StyleSheet.absoluteFill,{width:'100%',height:'100%'}]}/>}
  </View>;
}

// Render the same identity under the poster and the live clip. Never put a
// search suggestion, price estimate or an unrelated district in this slot.
export function FilmIdentity({clip,full=false,failed=false}:{clip:Clip; full?:boolean; failed?:boolean}) {
  return <View style={full ? s.words : s.details} pointerEvents="none">
    {failed ? <Text accessibilityLiveRegion="polite" style={s.meta} numberOfLines={2} adjustsFontSizeToFit>{S.miradorFailure}</Text> : <>
      {!!clip.title && <Text style={[s.title,full ? s.head : s.name]} numberOfLines={full ? 2 : 1}
        maxFontSizeMultiplier={full ? undefined : 1.15}>{clip.title}</Text>}
      {!!clip.byline && <Text style={[s.meta,!full && s.byline]} numberOfLines={1}
        maxFontSizeMultiplier={full ? undefined : 1.15}>{clip.byline}</Text>}
    </>}
  </View>;
}

type Props = {
  fadeExit?:FilmExit;
  resume?:{time:number;paused:boolean};
  leaving:boolean; footer:ReturnType<typeof reelFooter>; narrow:boolean;
  reflect?:(seconds:number)=>void;
  exhibit?:(request:Exhibit)=>void;
  dock:boolean; undock:()=>void;
  manual:()=>void; district:number; clip:Clip; active:boolean; full:boolean; expand:(value:boolean)=>void; reduced:boolean;
  sound:boolean; quiet:()=>void; interrupt:()=>void; failed:()=>void; playing:(value:boolean,intended:boolean)=>void;
  step:(delta:number)=>void; count:number; index:number; offline:boolean; retry:()=>void;
  muted:boolean; setMuted:(value:boolean)=>void; speaking:boolean;
};

function Mark({icon}:{icon:string}) {
  if (icon === 'expand') return <View style={{width:14,height:14}}>
    {[0,1,2,3].map(i=><View key={i} style={{position:'absolute',left:(i%2)*8,top:i>1 ? 8 : 0,
      width:6,height:6,borderColor:'#FFF7E6',borderTopWidth:i<2 ? 1.5 : 0,borderBottomWidth:i>1 ? 1.5 : 0,
      borderLeftWidth:i%2===0 ? 1.5 : 0,borderRightWidth:i%2===1 ? 1.5 : 0}} />)}
  </View>;
  if (icon === 'audio' || icon === 'mute') return <View style={{width:18,height:18,justifyContent:'center'}}>
    <View style={{backgroundColor:'#FFF7E6',width:5,height:6,borderRadius:1}} />
    <View style={{position:'absolute',left:2,borderRightWidth:7,borderRightColor:'#FFF7E6',borderTopWidth:6,
      borderBottomWidth:6,borderTopColor:'transparent',borderBottomColor:'transparent'}} />
    {icon === 'mute' ? <Text maxFontSizeMultiplier={1} style={{position:'absolute',right:0,color:'#FFF7E6',fontSize:12}}>×</Text> :
      <View style={{position:'absolute',left:8,width:8,height:12,borderRadius:6,borderRightWidth:1.5,borderColor:'#FFF7E6'}}/>}
  </View>;
  return <Text maxFontSizeMultiplier={1.15} style={s.glyph}>{icon}</Text>;
}

function Control({name,icon,press,on}: {name:string; icon:string; press:()=>void; on?:boolean}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={name} onPress={press}
    style={({pressed})=>[s.hit,pressed && s.down]}>
    <View style={[s.dot,on && s.chosen]}><Mark icon={icon} /></View>
  </Pressable>;
}

export function Film(props:Props) {
  const [second,alternate] = useState(false);
  const {clip,failed} = props;
  const next = useCallback(() => {
    if (!second && clip.alternate) alternate(true);
    else failed();
  },[second,failed,clip]);
  const src = second ? clip.alternate ?? clip.src : clip.src;
  return <Playback key={String(src)} {...props} src={src} failed={next} />;
}

function Playback({fadeExit,resume,leaving,footer,narrow,reflect,exhibit,manual,district,clip,src,active,dock,undock,full,expand,reduced,sound,quiet,interrupt,failed,playing,step,count,index,offline,retry,muted,setMuted,speaking}:
  Props & {src:string|number}) {
  const auth = useAuth();
  const token = useRef(sessionToken()).current;
  const [paused,pause] = useState(reduced || !!resume?.paused);
  // A screen reader talks over a video, so with one on the sound waits for the member's tap.
  const [readerChose,choose] = useState(false);
  const [ended,end] = useState(false);
  const [error,setError] = useState(false);
  const [actionError,setActionError] = useState(false);
  const [painted,paint] = useState(false);
  const [revealed, revealFilm] = useState(false);
  const [buffering,buffer] = useState(false);
  const [show,controls] = useState(true);
  const [screenReader,assist] = useState<boolean | null>(null);
  const [cc,caption] = useState(false);
  const [lines,setLines] = useState<ReturnType<typeof cues>>([]);
  const [line,subtitle] = useState('');
  const [tick,touch] = useState(0);
  const progress = useRef(new Animated.Value(0)).current;
  const alpha = useRef(new Animated.Value(0)).current;
  const buttons = useRef(new Animated.Value(1)).current;
  const watched = useRef({seconds:0,replay:false,last:resume?.time??0});
  const broken = useRef(false);
  const navigating = useRef(false);
  const changing=useRef(false);
  const advance=useCallback((delta:number)=>{
    if (!active || changing.current || count<2) return;
    if (reduced || !painted) {step(delta);return;}
    changing.current=true;
    Animated.timing(alpha,{toValue:0,duration:155,useNativeDriver:true}).start(({finished})=>{
      changing.current=false;
      if(finished)step(delta);
    });
  },[active,alpha,painted,count,reduced,step]);
  useLayoutEffect(()=>{
    if(!active && changing.current) {
      alpha.stopAnimation();
      alpha.setValue(1);
      changing.current=false;
    }
  },[active,alpha]);
  const {motion,soundOn,audible} = screenPlayback({
    active, paused, ended, error, sound, muted, speaking, screenReader, readerChose,
  });
  const live = motion && painted;
  const source = useMemo(()=>!clip.id ? playable(src) : {uri:SERVER_URL+src,
    ...(token ? {headers:{Authorization:'Bearer '+token}} : {})},[src,clip.id,token]);
  const player = useVideoPlayer(source,p=>{
    if (resume && resume.time>0) p.currentTime=resume.time;
    p.loop = false; p.muted = !audible; p.audioMixingMode = 'auto'; p.timeUpdateEventInterval = .16;
  });

  useExitFade(player,active&&!leaving?fadeExit:undefined);
  useLayoutEffect(() => {
    if (!leaving || !audible) { player.volume = 1; return; }
    const start = performance.now();
    const fade = setInterval(() => {
      const elapsed = performance.now() - start;
      player.volume = outgoingVolume(elapsed);
      if (elapsed >= handoffMs) clearInterval(fade);
    }, 20);
    return () => clearInterval(fade);
  }, [player, leaving, audible]);

  const flush = useCallback(()=>{
    const state = watched.current;
    if (clip.id && state.seconds > .1) report(clip.id,token,'view',Math.round(state.seconds*1000),state.replay);
  },[clip.id,token]);
  const problem = useCallback(()=>{
    if (broken.current) return;
    broken.current = true;
    if (!clip.id && offline || typeof src === 'number') setError(true);
    else failed();
  },[failed,src,clip.id,offline]);
  const reveal = useCallback(()=>{ controls(true); touch(n=>n+1); },[]);
  useEventListener(player,'statusChange',({status}) => { buffer(status === 'loading'); if (status === 'error') problem(); });
  useEventListener(player,'timeUpdate',({currentTime})=>{
    if (resume && !ended && currentTime>0) resume.time=currentTime;
    reflect?.(currentTime);
    const state = watched.current;
    if (live) state.seconds += Math.min(.65,Math.max(0,currentTime-state.last));
    state.last = currentTime;
    if (player.duration > 0) progress.setValue(Math.max(0,Math.min(1,currentTime/player.duration)));
    if (cc) subtitle(lines.find(c=>c.from<=currentTime && currentTime<c.to)?.text ?? '');
  });
  useEventListener(player,'playToEnd',()=>{
    if (!active || leaving || ended || broken.current) return;
    if (count > 1 && !reduced && !screenReader && index+1 < count) advance(1);
    else {if(resume){resume.time=0;resume.paused=true;}end(true);reveal();flush();}
  });
  useLayoutEffect(()=>{
    if (player.status === 'error') { problem();return; }
    player.muted = !audible;
    if (motion) player.play();
    else player.pause();
  },[motion,audible,player,problem]);
  // Stop before Expo releases this player or a new clip or district takes the stage.
  useLayoutEffect(()=>()=>{ player.muted = true; player.pause(); },[player]);
  useEffect(()=>{
    if (reduced) pause(true);
  },[reduced]);
  useEffect(()=>{
    if (!active) flush();
  },[active,flush]);
  useEffect(()=>{
    if (!motion || (painted && !buffering)) return;
    const timer = setTimeout(problem,7600);
    return ()=>clearTimeout(timer);
  },[motion,painted,buffering,problem]);
  useEffect(()=>{
    playing(live&&!buffering,!paused&&!ended&&!error);
    return ()=>playing(false,false);
  },[live,buffering,paused,ended,error,playing]);
  useEffect(()=>()=>flush(),[flush]);
  useEffect(()=>{
    if (!painted) return;
    const fade = Animated.timing(alpha,{toValue:1,duration:reduced ? 0 : 210,useNativeDriver:true});
    fade.start(({finished}) => { if (finished) revealFilm(true); });
    return ()=>fade.stop();
  },[painted,reduced,alpha]);
  useEffect(()=>{
    let current = true;
    const sub = AccessibilityInfo.addEventListener('screenReaderChanged',enabled=>{
      current = false;
      assist(enabled);
    });
    void AccessibilityInfo.isScreenReaderEnabled().catch(()=>false).then(value=>{
      if (current) assist(value);
    });
    return ()=>{ current = false; sub.remove(); };
  },[]);
  useEffect(()=>{
    if (!live || reduced || screenReader || actionError || buffering) { controls(true);return; }
    if (!show) return;
    const timer = setTimeout(()=>controls(false),full ? 3400 : 2800);
    return ()=>clearTimeout(timer);
  },[tick,full,live,show,reduced,screenReader,actionError,buffering]);
  useEffect(()=>{
    const anim = Animated.timing(buttons,{toValue:show ? 1 : 0,duration:reduced ? 0 : 180,useNativeDriver:true});
    anim.start();
    return ()=>anim.stop();
  },[show,buttons,reduced]);
  useEffect(()=>{
    if (!full || !cc || !clip.captions || lines.length) return;
    const controller = new AbortController();
    void fetch(SERVER_URL+clip.captions,{signal:controller.signal,
      headers:clip.id && token ? {Authorization:'Bearer '+token} : {}}).then(r=>r.ok ? r.text() : '')
      .then(s=>{if (!controller.signal.aborted) setLines(cues(s));}).catch(()=>undefined);
    return ()=>controller.abort();
  },[cc,full,lines.length,clip,token]);

  const swipe = useMemo(()=>PanResponder.create({
    onMoveShouldSetPanResponderCapture:(_,g)=>count>1 && Math.abs(g.dy)>10 && Math.abs(g.dy)>Math.abs(g.dx)*1.4,
    onPanResponderRelease:(_,g)=>{ if (Math.abs(g.dy)>31) {manual();advance(g.dy<0 ? 1 : -1);} },
  }),[count,advance,manual]);
  useEffect(()=>{ if(resume && !ended) resume.paused=paused; },[resume,paused,ended]);
  const toggle = ()=>{
    reveal();
    if (ended) {
      player.currentTime = 0; watched.current.last = 0; watched.current.replay = true;
      end(false);pause(false);
    } else pause(value=>!value);
  };
  const volume = ()=>{
    reveal();
    if (soundOn) {setMuted(true);return;}
    // Turning it up takes the sound back: Roxi's greeting stops, the app's sound comes on.
    interrupt(); if (!sound) quiet(); setMuted(false); choose(true);
  };
  const size = ()=>{reveal();expand(!full);};
  const act = async (details=false)=>{
    const action = details ? null : clip.action;
    const path = action?.page ?? clip.page;
    if (!path || navigating.current || sessionToken() !== token) return;
    navigating.current = true;
    pause(true);if(resume)resume.paused=true;interrupt();setActionError(false);
    try {
      if (clip.id && action) report(clip.id,token,'link');
      if (action?.whatsapp && auth.status === 'signed_in') {
        try { await Linking.openURL(action.whatsapp);return; } catch { /* The item's own page is always available. */ }
      }
      if (!driver.go(path)) await WebBrowser.openBrowserAsync(SERVER_URL+path);
    } catch {setActionError(true);}
    finally {navigating.current = false;}
  };

  const action = clip.action;
  const art=cinemaRequest(clip);
  const button = action?.label ?? (clip.page ? S.miradorProfile : null);
  const transport = ended ? S.marketReplay : paused ? S.marketStart : S.marketPause;
  const floating = !full && !dock;
  return <>
    <View style={[s.video,{bottom:floating ? footer.height : 0,borderRadius:full ? 0 : 7}]} {...swipe.panHandlers}>
      {(!revealed || ended) && <FilmCover poster={clip.poster} district={district}/>}
      <Animated.View testID="mirador-film" collapsable={false} pointerEvents="none" style={[StyleSheet.absoluteFill,{opacity:ended ? 0 : alpha}]}>
        <VideoView player={player} nativeControls={false} surfaceType="textureView" contentFit="contain"
          onFirstFrameRender={()=>paint(true)} style={StyleSheet.absoluteFill} />
      </Animated.View>
      {painted && buffering && motion && <View pointerEvents="none" style={{position:'absolute',bottom:0,left:'34%',
        width:'32%',height:1,backgroundColor:'#FBD39B'}}/>}
      <Pressable accessibilityRole="button" accessibilityLabel={dock ? S.docked : full ? S.miradorToggle : S.miradorExpand}
        onPress={()=>dock ? undock() : full ? show ? controls(false) : reveal() : size()} onLongPress={full ? undefined : reveal} style={StyleSheet.absoluteFill} />
      {full && cc && !!line && <Text style={[s.sub,{bottom:show ? 184 : 110}]}>{line}</Text>}
      {clip.ai && <Text style={[s.ai,{bottom:full ? 152 : 5}]}>{S.miradorAI}</Text>}
      {!floating && <Animated.View pointerEvents={show ? 'box-none' : 'none'} importantForAccessibility={show ? 'auto':'no-hide-descendants'}
        style={[s.toolbar,{opacity:buttons}]}>
        <Control name={soundOn ? S.soundOff : S.soundOn} icon={soundOn ? 'audio' : 'mute'} press={volume} on={soundOn} />
        {!error && <Control name={transport} icon={ended ? '↻' : paused ? '▷' : 'Ⅱ'} press={toggle} />}
        {full && clip.captions && <Control name={S.miradorCC} icon="CC" press={()=>{reveal();caption(!cc);}} on={cc} />}
        <Control name={dock ? S.docked : full ? S.miradorShrink : S.miradorExpand} icon={full ? '×' : 'expand'} press={dock?undock:size} />
      </Animated.View>}
      {full && show && count > 1 && <View style={s.arrows}>
        <Control name={S.miradorPrev} icon="‹" press={()=>{manual();advance(-1);}} />
        <Text style={s.meta}>{index+1} / {count}</Text>
        <Control name={S.miradorNext} icon="›" press={()=>{manual();advance(1);}} />
      </View>}
      {error && <Pressable onPress={retry} accessibilityRole="button" style={s.error}>
        <Text style={s.meta}>{S.playbackError} {S.shopRetry}</Text>
      </Pressable>}
      <Animated.View pointerEvents="none" style={[s.track,{bottom:full ? 0 : 3,opacity:buttons}]}>
        <Animated.View style={[s.time,{transform:[{scaleX:progress}]}]}/>
      </Animated.View>
    </View>
    {!dock && <View pointerEvents="box-none" style={[s.footer,{height:footer.height},full && (show || !!button) && s.large]}>
      {(full ? show || !!button : footer.info) &&
        <FilmIdentity clip={clip} full={full} failed={actionError && floating}/>}
      {floating && footer.controls && <View style={s.inline}>
        <Control name={soundOn ? S.soundOff : S.soundOn} icon={soundOn ? 'audio' : 'mute'} press={volume} on={soundOn} />
        {!error && <Control name={transport} icon={ended ? '↻' : paused ? '▷' : 'Ⅱ'} press={toggle} />}
        {!narrow && (count > 1
          ? <Control name={S.miradorNext} icon="›" press={()=>{manual();advance(1);}} />
          : <Control name={S.miradorExpand} icon="expand" press={size} />)}
      </View>}
      {full&&show&&art&&exhibit&&<Pressable accessibilityRole="button" style={{alignSelf:'flex-start',minHeight:44,justifyContent:'center',paddingHorizontal:15,borderRadius:23,backgroundColor:'#18150FF2'}}
        onPress={()=>{interrupt();exhibit(art);}}><Text style={{fontSize:15,color:'#F5D59D'}}>Ver con Roxi  ›</Text></Pressable>}
      {(full || !!button) && <View style={s.row} pointerEvents="box-none">
        {button ? <Pressable accessibilityRole="link" accessibilityHint={action?.whatsapp ? S.miradorMessage : undefined}
          style={({pressed})=>[s.cta,pressed && s.down]} onPress={()=>void act()}>
          <Text adjustsFontSizeToFit numberOfLines={1} style={s.ctaText}>{button}  ›</Text>
        </Pressable> : null}
        {full && show && offline && <Pressable accessibilityRole="button" onPress={retry} style={s.extra}>
          <Text style={s.meta}>{S.miradorRefresh}</Text></Pressable>}
        {full && show && action && clip.page && <Pressable accessibilityRole="link" style={s.extra} onPress={()=>void act(true)}>
          <Text style={s.meta}>{S.miradorProfile}</Text></Pressable>}
      </View>}
      {full && show && action?.signIn && auth.status === 'signed_out' && <Pressable accessibilityRole="button"
        style={s.extra} onPress={()=>{pause(true);interrupt();void auth.signIn('any');}}>
        <Text style={s.meta}>{S.miradorAccess}</Text></Pressable>}
      {full && actionError && <Text accessibilityLiveRegion="polite" style={s.meta}>{S.miradorFailure}</Text>}
    </View>}
  </>;
}

const s = StyleSheet.create({
  video:{position:'absolute',top:0,left:0,right:0,overflow:'hidden',backgroundColor:'#030408'},
  toolbar:{position:'absolute',top:0,left:0,right:0,flexDirection:'row',justifyContent:'space-between'},
  hit:{minHeight:48,minWidth:48,width:48,flexShrink:1,alignItems:'center',justifyContent:'center'},
  dot:{backgroundColor:'#060A10B0',height:29,minWidth:29,borderRadius:16,alignItems:'center',justifyContent:'center'},
  chosen:{backgroundColor:'#79511C'},
  glyph:{fontSize:16,fontWeight:'600',color:'#FFF7E6'},
  ai:{position:'absolute',left:5,paddingVertical:2,paddingHorizontal:5,color:'#FFF2D3',fontSize:11,backgroundColor:'#000C',borderRadius:4},
  track:{position:'absolute',left:5,right:5,height:1.5,backgroundColor:'#FFFFFF44'},
  time:{flex:1,backgroundColor:'#FED696',transformOrigin:'left center'},
  sub:{position:'absolute',alignSelf:'center',maxWidth:'94%',backgroundColor:'#000C',color:'#fff',fontSize:17,padding:5,textAlign:'center'},
  footer:{position:'absolute',bottom:0,left:0,right:0,justifyContent:'flex-end'},
  inline:{height:44,flexDirection:'row',justifyContent:'space-evenly',alignItems:'center'},
  details:{height:42,backgroundColor:'#0C1016EB',borderBottomLeftRadius:8,borderBottomRightRadius:8,justifyContent:'center',paddingHorizontal:5,overflow:'hidden'},
  name:{lineHeight:17,includeFontPadding:false},
  byline:{lineHeight:15,includeFontPadding:false,color:'#D0C3AE'},
  large:{height:'auto',bottom:0,paddingHorizontal:14,paddingTop:32,paddingBottom:14,
    backgroundImage:'linear-gradient(180deg, transparent 0%, rgba(5,5,7,.86) 28%, #08080A 95%)'},
  title:{fontSize:13,fontWeight:'600',color:'#FFF9EA',textShadowColor:'#000',textShadowRadius:4},
  words:{paddingHorizontal:4,marginTop:3,flexShrink:1},
  head:{fontFamily:'serif',fontSize:25,marginBottom:4},
  meta:{color:'#F4E4C8',fontSize:12,textShadowColor:'#000',textShadowRadius:4},
  row:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',minHeight:48,marginTop:8},
  cta:{minHeight:50,flex:1,backgroundColor:'#ECCB8C',justifyContent:'center',alignItems:'center',paddingHorizontal:6,borderRadius:25,backgroundImage:'linear-gradient(165deg, #FCE7B9 0%, #EBC889 57%, #D9B06C 100%)',
    borderColor:'#FBE5B8',borderWidth:1},
  ctaText:{fontSize:15,fontWeight:'600',color:'#171005'},
  extra:{minHeight:48,paddingHorizontal:10,alignItems:'center',justifyContent:'center',backgroundColor:'#0009'},
  down:{opacity:.75},
  arrows:{position:'absolute',right:0,top:'38%',alignItems:'center',backgroundColor:'#0005'},
  error:{position:'absolute',left:4,right:4,bottom:5,minHeight:34,justifyContent:'center',backgroundColor:'#090D12EE'},
});
