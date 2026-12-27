import { requireOptionalNativeModule } from 'expo';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import A, { cancelAnimation, Easing, interpolate, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { useAuth } from '../../../mobile/src/business/auth';
import { aperture, glassBox, reelFooter, type StageBox } from './glass';
import { ContactLight, edge, type Reach, useOpening } from './GlassEntrance';
import { useReel } from './useReel';
import { Film, FilmCover, FilmIdentity } from './Film';
import { Reflection, type Mirror } from './Reflection';
import {viewing,type Viewing} from './audience';
import {ObsidianGlass,type Pane} from './ObsidianGlass';
import { Perch } from './Visitor';
import { showcases } from './showcase';
import { colors } from './Light';

const caustic = require('../../assets/districts/nocturna/pool.png');
const star = require('../../assets/districts/nexus/star.png');
const rim = require('../../assets/districts/nexus/mirador-rim.png');
const nativeLight = requireOptionalNativeModule<{sample:()=>Promise<number[]|null>}>('MiradorLight');
import type {Exhibit} from './roomLogic';
type Props = {
  onReach: (reach: Reach | null) => void;
  leaving:boolean; atmosphere:boolean;rememberPane:(box:Pane)=>void;
  exhibit?:(request:Exhibit)=>void;
  place?:string; dock:boolean; undock:()=>void;
  stage:StageBox; total:number; id:number; general:boolean; full:boolean; expand:(wide:boolean)=>void;
  ready:boolean; quick:boolean; performed:()=>void; active:boolean; reduced:boolean;
  sound:boolean; quiet:()=>void; interrupt:()=>void;
  onWatch:(watching:Viewing)=>void;
  reserveAudio:(reserved:boolean)=>void;
  muted:boolean; setMuted:(value:boolean)=>void; speaking:boolean;
};

function hue(rgb:number[],start:number) {
  const peak = Math.max(...rgb.slice(start,start+3),1);
  return '#' + rgb.slice(start,start+3).map(c => Math.round(Math.min(255,c*(1+94/(peak+32)))).toString(16).padStart(2,'0')).join('');
}

function useSpill(playing:boolean,id:number) {
  const hair = useSharedValue<string>(colors[id]);
  const floor = useSharedValue<string>('#EFBD76');
  useEffect(() => {
    if (!playing || !nativeLight) return;
    let off = false;
    let timer: ReturnType<typeof setTimeout>;
    const read = async () => {
      const start = Date.now();
      const sample = await nativeLight.sample().catch(()=>null);
      if (off || !sample || sample.length !== 6) return;
      hair.value = withTiming(hue(sample,0),{duration:360});
      floor.value = withTiming(hue(sample,3),{duration:410});
      // Limit readback on slower hardware. No polling in the background or in cinema.
      if (Date.now()-start < 125) timer = setTimeout(read,390);
    };
    timer = setTimeout(read,430);
    return () => { off = true; clearTimeout(timer); };
  },[playing,hair,floor]);
  const cast = useAnimatedStyle(() => ({tintColor:hair.value}));
  const pool = useAnimatedStyle(() => ({tintColor:floor.value}));
  return {cast,pool};
}

export function Mirador(props:Props) {
  const {member,status} = useAuth();
  const {phase,frame,finish} = useOpening({...props,quick:props.quick || props.full});
  // Keep the arrival cue. Once open, give the reel exclusive sound through clip changes,
  // buffering and full-screen transitions. A district zoom unmounts this screen.
  const {reserveAudio, onReach, ready, active, reduced} = props;
  // Share the actual decoder clock, never duplicate the room above the hand.
  useLayoutEffect(() => {
    if (phase !== 'reach' || !ready || !active || reduced) return;
    onReach({frame, finish});
    return () => onReach(null);
  }, [phase, ready, active, reduced, frame, finish, onReach]);
  const landed = phase === 'landed';
  useLayoutEffect(() => {
    if (!landed) return;
    reserveAudio(true);
    return () => reserveAudio(false);
  },[landed,reserveAudio]);
  // A session boundary invalidates action links, including any private contact.
  return <Glass key={status+'-'+(member?.yayId ?? '')} {...props} phase={phase} frame={frame}
    checking={status === 'checking'} />;
}

function Glass(props: Props & Pick<ReturnType<typeof useOpening>, 'frame'|'phase'> & {checking:boolean}) {
  const {stage,id,general,checking,active,full,total,reduced,frame,phase} = props;
  const reel = useReel(id,general,checking,props.place);
  const {clip} = reel;
  const dock=props.dock;
  const product = clip.action?.kind === 'order' || clip.action?.kind === 'want';
  const footer = reelFooter(stage.height, !!(clip.action?.label || clip.page));
  const box = useMemo(()=>glassBox(stage,clip.aspect,product,footer.height),[stage,clip.aspect,product,footer.height]);
  const [playingClip,setPlayingClip]=useState<string|number|null>(null);
  const [stopped,setStopped]=useState<string|number|null>(null);
  const setRunning=useCallback((playing:boolean,intended:boolean)=>{
    setPlayingClip(playing ? clip.src : null);
    setStopped(intended ? null : clip.src);
  },[clip.src]);
  const running=playingClip===clip.src;
  const [engaged,engage] = useState(false);
  const [pendingClip,stepManually] = useState<string|number|null>(null);
  const manualStep=pendingClip!==null;
  const manual=useCallback(()=>stepManually(clip.src),[clip.src]);
  const {onWatch}=props;
  const state=viewing(active,phase==='landed'&&!reel.loading,stopped!==clip.src,running,manualStep);
  useLayoutEffect(()=>{onWatch(state);return ()=>onWatch('off');},[state,onWatch]);
  useEffect(()=>{
    if(!active){engage(false);stepManually(null);return;}
    if(!running)engage(false);
    else if(manualStep && pendingClip!==clip.src){engage(true);stepManually(null);}
  },[active,running,manualStep,pendingClip,clip.src]);
  // Release stalled manual swipes, including a failed network fallback.
  useEffect(()=>{
    if(!manualStep)return;
    const timer=setTimeout(()=>stepManually(null),9000);
    return ()=>clearTimeout(timer);
  },[manualStep]);
  const live = phase === 'landed';
  const mirror=useRef<Mirror>(null);
  const reflect=useCallback((seconds:number)=>mirror.current?.time(seconds),[]);
  const room=props.atmosphere && active && live && !dock && !full && !reduced;
  const {rememberPane}=props;
  useLayoutEffect(()=>{
    if(room)rememberPane(box);
  },[room,box,rememberPane]);
  const {cast,pool} = useSpill(room && running && active && !dock && !full && live && !reduced,id);
  const zoom = useSharedValue(0);
  const float = useSharedValue(0);
  const span = useSharedValue(box.height);
  const upper = useSharedValue(box.top);
  const extent = useSharedValue(box.width);
  useEffect(() => {
    const duration = reduced ? 0 : 340;
    upper.value = withTiming(box.top,{duration});
    span.value = withTiming(box.height,{duration});
    extent.value = withTiming(box.width,{duration});
  },[box,reduced,upper,span,extent]);
  useEffect(() => {
    zoom.value = withTiming(full ? 1 : 0,{duration:reduced ? 0 : full ? 445 : 335,easing:Easing.inOut(Easing.cubic)});
  },[full,reduced,zoom]);
  useEffect(() => {
    if (active && live && !reduced && !full && running) {
      float.value = withRepeat(withTiming(1,{duration:3700,easing:Easing.inOut(Easing.sin)}),-1,true);
    } else float.value = withTiming(0,{duration:reduced ? 0 : 320});
    return () => cancelAnimation(float);
  },[active,live,full,running,reduced,float]);

  const darkness = useAnimatedStyle(()=>({opacity:zoom.value}));
  const ambient = useAnimatedStyle(()=>({
    opacity:dock ? 0 : (1-zoom.value)*interpolate(frame.value,[40,52,75,124],[0,.57,.35,running ? .93 : .34],'clamp'),
  }));
  const reserved = !dock && !full ? footer.height : 0;
  const pane = useAnimatedStyle(()=>{
    const f = frame.value, z = zoom.value;
    if (dock) {
      const width=Math.min(stage.width-32,238);
      return {opacity:1,left:(stage.width-width)/2,top:6,width,height:134,borderRadius:10,
        transform:[{perspective:820},{rotateY:'0deg'}]};
    }
    const side = 1-z;
    const u = reduced ? 1 : interpolate(f,[41,52,73,92,110],[0,.045,.57,.94,1],'clamp');
    const v = reduced ? 1 : interpolate(f,[41,58,86,107],[0,.88,.976,1],'clamp');
    const {left:x,width} = reduced || f >= 129 ? {left:box.left,width:extent.value} :
      aperture(box.left,edge(f,box),extent.value,u);
    const y = upper.value*v + (1-v)*box.tip;
    return {
      opacity:reduced ? interpolate(f,[0,138],[0,1],'clamp') : interpolate(f,[41,47,65],[0,.68,1],'clamp'),
      left:x*side,top:(y-1.7*float.value)*side,width:width*side+stage.width*z,
      height:Math.max(1,span.value*v*side+total*z) + reserved,
      borderRadius:(product ? 10 : 7)*side,
      transform:[{perspective:820},{rotateY:(reduced ? 0 : (6.4+float.value*.95)*side)+'deg'}],
    };
  });
  const edgeLight = useAnimatedStyle(()=>({
    opacity:interpolate(frame.value,[39,55,94,119,139],[0,1,.36,.89,.48],'clamp') * (1-zoom.value),
  }));
  const lens = useAnimatedStyle(()=>({
    opacity:interpolate(frame.value,[52,75,111,139],[0,.54,.94,1],'clamp'),
  }));
  // Wait for the panel to settle before laying readable text over it.
  const caption = useAnimatedStyle(()=>({
    opacity:reduced ? 1 : interpolate(frame.value,[114,127],[0,1],'clamp'),
  }));
  const floor = box.floor;
  const ready = live && !reel.loading;
  return <View style={[StyleSheet.absoluteFill,{zIndex:6}]} pointerEvents={live ? 'box-none':'none'}
    accessibilityViewIsModal={full} importantForAccessibility={live ? 'auto' : 'no-hide-descendants'}>
    {active && props.atmosphere && !reduced && !full && !dock && (phase==='reach'||phase==='short') &&
      <ObsidianGlass box={box} delay={phase==='reach'?465:0} quick={phase==='short'}/>}
    <A.View pointerEvents="none" style={[StyleSheet.absoluteFill,ambient]}>
      {room&&!clip.id&&<Reflection key={String(clip.src)} ref={mirror} layer="cine"
        clip={showcases[id]?.key==='mercado'?'mercadito-v2':showcases[id]?.key??''} width={box.width}
        left={box.left} top={floor-2} height={Math.max(15,Math.min(box.width*.39,total-floor,stage.y+stage.height-floor))}/>}
      {room&&[.13,.49,.74].map((f,i)=><A.Image key={i} source={star} fadeDuration={0} resizeMode="stretch"
        style={[{position:'absolute',left:box.left+box.width*f-12,top:floor-26,width:24,height:54+9*i,opacity:.29},pool]}/>)}
      {live && !running && <A.Image source={rim} fadeDuration={0} resizeMode="stretch" style={[{position:'absolute',left:box.body.left,
        top:stage.y+box.body.top,width:box.body.plate,height:box.body.height,opacity:.52},cast]} />}
      <A.Image source={caustic} fadeDuration={0} resizeMode="stretch" style={[{position:'absolute',
        left:box.left-box.width*.39,top:floor-46,width:box.width*1.86,height:94,opacity:.69},pool]}/>
      <A.Image source={star} fadeDuration={0} resizeMode="stretch" style={[{position:'absolute',left:box.left-box.width*.32,
        top:floor-23,width:box.width*1.64,height:56,opacity:.75},pool]} />
      <A.Image source={star} fadeDuration={0} resizeMode="stretch" style={[{position:'absolute',left:box.left,
        top:floor-3,width:box.width,height:8,opacity:product ? .9 : .45},pool]} />
      <A.Image source={star} fadeDuration={0} resizeMode="stretch" style={[{position:'absolute',left:box.left+box.width*.84,
        top:box.top-14,width:box.width*.32,height:box.height+28,opacity:.12},cast]} />
    </A.View>
    <A.View pointerEvents={full ? 'auto':'none'} style={[StyleSheet.absoluteFill,{backgroundColor:'#000'},darkness]} />
    <A.View onTouchStart={()=>engage(true)} style={[styles.sheet,pane]}>
      {!ready && <A.View pointerEvents="none" style={[StyleSheet.absoluteFill,styles.center,{bottom:reserved},lens]}>
        <FilmCover poster={clip.poster} district={id}/>
      </A.View>}
      {!ready && !reel.loading && reserved > 0 && footer.info &&
        <A.View pointerEvents="none" style={[{position:'absolute',bottom:0,left:0,right:0,height:reserved},caption]}>
          <FilmIdentity clip={clip}/>
        </A.View>}
      {ready && <Film footer={footer} narrow={box.width < 132} reflect={reflect} key={String(clip.src)+'-'+reel.cycle} {...props} district={id} clip={clip} count={reel.count} index={reel.index}
        manual={manual} step={reel.step} failed={reel.failed} offline={reel.offline} retry={reel.retry} playing={setRunning} />}
      <A.View pointerEvents="none" style={[StyleSheet.absoluteFill,styles.bevel,{bottom:reserved},edgeLight]}>
        <View style={styles.inside}/>
        <View style={styles.highlight} /><View style={styles.foot} />
      </A.View>
    </A.View>
    <Perch ceiling={stage.y} play={room&&running&&!engaged&&!props.speaking&&box.top-stage.y>62} width={stage.width}
      x={box.left+box.width*.44} y={box.top} sound={false}/>
    {!reduced && phase !== 'landed' && phase !== 'waiting' && <ContactLight box={box} frame={frame} />}
  </View>;
}

const styles = StyleSheet.create({
  center:{backgroundColor:'rgba(25,37,47,.47)',alignItems:'center',justifyContent:'center'},
  sheet:{position:'absolute',overflow:'hidden',backgroundColor:'transparent'},
  bevel:{borderWidth:1,borderRadius:7,borderTopColor:'#F5D192',borderRightColor:'#A7CADA',borderLeftColor:'#8ACEFF',
    borderBottomColor:'#DDC392',overflow:'hidden'},
  inside:{position:'absolute',top:2,left:2,right:2,bottom:2,borderWidth:StyleSheet.hairlineWidth,
    borderRadius:5,borderColor:'rgba(210,228,242,.32)',borderBottomColor:'rgba(231,182,112,.13)'},
  highlight:{position:'absolute',top:0,left:'5%',width:'31%',height:1,backgroundColor:'#F8FBFF'},
  foot:{position:'absolute',bottom:0,right:'9%',width:'21%',height:1,backgroundColor:'#FFF0C8'},
});
