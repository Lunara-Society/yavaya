import { useEventListener } from 'expo';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, Pressable, StyleSheet, View } from 'react-native';
import { framing, scaleOf, signature } from './continuity';
import { Hand, type Reach } from './GlassEntrance';
import { blocking, type StageBox } from './glass';
import { Reflection,type Mirror } from './Reflection';
import { Floor, Room, Surface } from './Floor';
import { Feather } from './Feather';
import { featherVisible } from './reach';
import { colors } from './Light';
import { Contact, useIgnition } from './Contact';
import { TapResponse } from './PalmEffects';
import {companion} from './audience';
import { performanceFor, type IdleState } from './idle';
import type { Performance } from './idle';
import { CheckIn, Moment } from './Studio';
import type { ReactNode } from 'react';
import { S } from '../strings';
import {
  after, anchor, arrivalMs, attention, contactPoint, resting, seekTime, catchFrame, fps, retarget, takes, withinTake,
  type createDirector, type Pose, type Selection, type Take,
} from './gesture';
import { Light, Miniature, PalmLight, type Flight } from './Light';

const RIM = require('../../assets/districts/nexus/refraction.png');
const STRIP = require('../../assets/districts/nexus/presentation.mp4');
const READY = require('../../assets/districts/nexus/ready.jpg');
const HELD = require('../../assets/districts/nexus/hold.jpg');
const track: number[][] = require('./palm.json');
const palm = anchor(track, takes.hold[0].start);

type Props = {
  reach: Reach | null;
  sharing:boolean;
  selected: Selection;
  origin: number | null;
  pick: number;
  idle: IdleState;
  district: Selection;
  idleSound: boolean;
  rain?:boolean;
  storm:boolean;
  holding:boolean;
  done: (cue:Performance|'check')=>void;
  active: boolean;
  sound: boolean;
  reduced: boolean;
  ambient: boolean;
  direct: ReturnType<typeof createDirector>;
  onObject: (at:{x:number;y:number}) => void;
  call:()=>void;
  portrait?: ReactNode;
  intro?: ReactNode;
  alongside: boolean;
  onStage: (box: StageBox) => void;
  settled: (id: Selection) => void;
  expanded: boolean;
  talking: boolean;
  response: number;
  onExpanded: (id: number) => void;
};

/** One decoder for all the takes. Wait for the seek before starting the light and reveal. */
export function Presenter({ reach, sharing, ambient, selected, origin, pick, idle, district, idleSound, rain, storm, holding, done, active, sound, reduced, direct, onObject, call, expanded, talking, response, onExpanded, portrait, intro, alongside, onStage, settled }: Props) {
  const player = useVideoPlayer(reduced ? null : STRIP, p => {
    p.muted = true;
    p.loop = false;
    p.audioMixingMode = 'mixWithOthers';
    p.timeUpdateEventInterval = .025;
  });
  const [bounds, setBounds] = useState({ width: 0, height: 0 });
  const [firstFrame, setFirstFrame] = useState(false);
  // The decoder can paint while hidden and briefly clear its texture on the first seek.
  // Keep the matching ready pose over it until the requested take actually advances.
  const [inMotion, setInMotion] = useState(false);
  const [failed, setFailed] = useState(false);
  const [flight, setFlight] = useState<Flight | null>(null);
  const [traveling, setTraveling] = useState(false);
  const target = useRef<Selection>(null);
  const pose = useRef<Pose>('ready');
  const take = useRef<Take>(takes.ready[0]);
  const lastFrame = useRef<number>(takes.ready[0].start);
  const pending = useRef(false);
  const seeking = useRef(false);
  const started = useRef(false);
  const seq = useRef(0);
  const reveal = useRef(new Animated.Value(0)).current;
  const yOffset = useRef(new Animated.Value(0)).current;
  const xOffset = useRef(new Animated.Value(0)).current;
  const still = reduced || failed;
  const moment = performanceFor(idle);
  const mirror=useRef<Mirror>(null);
  const sleep = idle === 'sleep';
  const checking = idle === 'check';
  const action = checking ? 'check' : moment;
  const moving = active && !still && !moment && !sleep;
  // The replay owns its opaque backing. Its last frames dissolve onto
  // the ready pose without fading the whole presenter through black.
  const welcoming = !!portrait || !!intro;
  const source = useRef({origin, pick});
  useEffect(() => { source.current = {origin, pick}; }, [origin, pick]);
  useIgnition(flight, moving && sound && !expanded && flight?.id === selected);
  const [contact, setContact] = useState<{x: number; y: number; id: number} | null>(null);
  useEffect(() => {
    if (!welcoming) return;
    started.current = false;
    setInMotion(false);
    pending.current = false;
    setFlight(null);
    player.currentTime = 0;
  }, [player, welcoming]);
  const {plate, height, left, top} = framing(bounds.width, bounds.height);
  const side = blocking(bounds.width,bounds.height);
  const offset = side.left + side.plate / 2 - bounds.width / 2;
  const slide = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const move = Animated.timing(slide, { toValue: alongside && !idle ? 1 : 0, useNativeDriver: true,
      duration: reduced || welcoming ? 0 : idle ? 518 : alongside ? 620 : 315, easing: Easing.inOut(Easing.cubic) });
    move.start();
    return () => move.stop();
  }, [slide, alongside, reduced, welcoming, !!idle]);
  // Reserve a clear strip below the soles while the check-in is captioned.
  const inset=useRef(new Animated.Value(0)).current;
  const reserve=checking||idle==='quiet'||idle==='aqui'||idle==='gracias'||idle==='hola'||idle==='buenas';
  useEffect(()=>{
    const position=Animated.timing(inset,{toValue:reserve?1:0,duration:reduced?0:reserve?458:410,
      easing:Easing.inOut(Easing.cubic),useNativeDriver:true});
    position.start();
    return ()=>position.stop();
  },[inset,reserve,reduced]);
  const margin=Math.max(0,Math.min(73,74-(bounds.height*.5-height*.444)));
  const size = plate * scaleOf(selected ?? 0);
  const expand = useRef(new Animated.Value(0)).current;
  const [viewing,setViewing]=useState(false);
  const [audience]=useState(companion);
  useLayoutEffect(()=>{audience.observe(sharing && moving && !expanded && !talking && !idle,Date.now());},
    [audience,sharing,moving,expanded,talking,idle]);
  const engaged = useRef(talking);
  const answer = useRef(response);
  const pendingNod = useRef(false);
  useEffect(() => {
    engaged.current = talking || checking;
    if (!talking) pendingNod.current = false;
    else if (answer.current !== response) pendingNod.current = true;
    answer.current = response;
  }, [talking, response, checking]);
  const launch = useCallback((id: number, frame: number) => {
    const ms = arrivalMs(take.current, frame);
    const end = Math.min(take.current.end - 1, frame + Math.round(ms * fps / 1000));
    setTraveling(true);
    setFlight({ ...source.current, id, ms, seq: ++seq.current, point: anchor(track, end) });
  }, []);

  const playSection = useCallback((name: Pose) => {
    name = attention(name, engaged.current, pendingNod.current);
    if (name === 'ack') pendingNod.current = false;
    if(name==='hold' && pose.current==='hold' && target.current!==null && audience.glance(Date.now()))name='cinema';
    setViewing(name==='cinema');
    let section = direct(name, target.current);
    if (name === 'hold' && section === take.current) section = direct(name, target.current);
    const start = name === 'catchUp' ? catchFrame(lastFrame.current) : section.start;
    take.current = section;
    pose.current = name;
    lastFrame.current = start;
    seeking.current = true;
    pending.current = name === 'receive' || name === 'exchange' || name === 'catchUp';
    if (name !== 'hold' && name !== 'cinema') setFlight(null);
    player.currentTime = seekTime(start);
    player.play();
  }, [direct, player, audience]);

  const begin = useCallback(() => {
    if (started.current || !moving || !plate || player.status !== 'readyToPlay') return;
    started.current = true;
    target.current = selected;
    playSection(selected === null ? 'ready' : 'receive');
  }, [moving, plate, player, selected, playSection]);

  useEventListener(player, 'statusChange', ({ status }) => {
    if (status === 'error') setFailed(true);
    if (status === 'readyToPlay') begin();
  });
  useEventListener(player, 'timeUpdate', ({ currentTime }) => {
    if (!started.current || !moving) return;
    const frame = Math.round(currentTime * fps);
    const section = take.current;
    // Old frames can still arrive on Android after a seek.
    if (frame < lastFrame.current) return;
    if (!withinTake(section, frame)) {
      // If the UI was blocked past the guard, do not run into an unrelated performance.
      if (!seeking.current && frame >= section.end) playSection(after(pose.current, target.current));
      return;
    }
    if (!inMotion && frame > section.start) setInMotion(true);
    seeking.current = false;
    lastFrame.current = frame;
    mirror.current?.time(currentTime);
    if (pending.current) {
      pending.current = false;
      if (target.current !== null) launch(target.current, frame);
    }
    if (!resting(pose.current)) {
      const p = anchor(track, frame);
      xOffset.setValue((p.x - palm.x) * plate);
      yOffset.setValue((p.y - palm.y) * height);
    }
    if (frame >= section.end - 2) playSection(after(pose.current, target.current));
  });
  useEventListener(player, 'playToEnd', () => {
    if (moving && started.current && !seeking.current) {
      if (pending.current && target.current !== null) launch(target.current, lastFrame.current);
      playSection(after(pose.current, target.current));
    }
  });

  useEffect(() => {
    player.muted = !moving || !sound || checking;
    if (player.status === 'error') setFailed(true);
    if (!moving) {
      player.pause();
      if (still) {
        started.current = false;
        pending.current = false;
        setFlight(null);
        xOffset.setValue(0);
        yOffset.setValue(0);
      }
      return;
    }
    if (started.current) player.play();
    else begin();
  }, [player, begin, moving, sound, still, xOffset, yOffset, checking]);

  // Android can grant audio focus to the call and pause a muted texture. A stalled
  // seek gets one retry. On persistent decoder failure, use the matching still.
  useEffect(() => {
    if (!moving) return;
    let sampled = -1;
    let retries = 0;
    const timer = setInterval(() => {
      if (!started.current) return;
      if (sampled !== lastFrame.current) { sampled = lastFrame.current; retries = 0; return; }
      if (++retries > 1) { setFailed(true); return; }
      player.currentTime = seekTime(lastFrame.current);
      player.play();
    }, 1300);
    return () => clearInterval(timer);
  }, [moving, player]);
  useEffect(() => {
    if (!moving || firstFrame) return;
    const timeout = setTimeout(() => setFailed(true), 4500);
    return () => clearTimeout(timeout);
  }, [moving, firstFrame]);

  useEffect(() => {
    if (!moving || !started.current || target.current === selected) return;
    target.current = selected;
    const next = retarget(pose.current, selected, lastFrame.current);
    if (pose.current !== next) playSection(next);
    else if (selected === null && talking && pose.current === 'ready') playSection('listen');
    else if (selected !== null && !pending.current) launch(selected, lastFrame.current);
    else setFlight(null);
  }, [selected, moving, playSection, launch, talking]);

  useEffect(() => {
    reveal.setValue(0);
    if (!flight || flight.id !== selected || still) {
      setTraveling(false);
      return;
    }
    setTraveling(true);
    const animation = Animated.timing(reveal, {
      delay: Math.round(flight.ms * .73), duration: Math.round(flight.ms * .27) + signature(flight.id).settle,
      toValue: 1, useNativeDriver: true, easing: Easing.out(Easing.cubic),
    });
    animation.start(({finished}) => {
      if (finished && flight.seq === seq.current) setTraveling(false);
    });
    return () => animation.stop();
  }, [flight, reveal, selected, still]);

  const visible = still ? selected : flight?.id === selected ? selected : null;
  // Keep the mounted decoder and its wrist offsets while the object comes forward.
  const ready = visible !== null && (still || !traveling);
  useEffect(() => {
    if (!ready || !alongside || !plate || !active || (!still && !firstFrame)) { settled(null); return; }
    // Give the wrist time to enter the hold take before the opposite hand reaches out.
    const timer = setTimeout(() => settled(visible), reduced ? 80 : still ? 670 : 580);
    return () => clearTimeout(timer);
  }, [settled,ready,alongside,active,visible,plate,still,firstFrame,reduced]);
  useEffect(() => { if (contact && (!moving || !expanded || contact.id !== selected)) setContact(null); }, [expanded, moving, selected, contact]);
  useEffect(() => {
    const zoom = expanded && ready;
    const animation = Animated.timing(expand, {
      toValue: zoom ? 1 : 0, duration: reduced ? 0 : zoom ? 365 : 255,
      easing: Easing.inOut(Easing.cubic), useNativeDriver: true,
    });
    animation.start(({finished}) => { if (finished && zoom && visible !== null) onExpanded(visible); });
    return () => animation.stop();
  }, [expanded, ready, expand, reduced, onExpanded, visible]);
  const to = (a: number,b: number) => expand.interpolate({inputRange:[0,1],outputRange:[a,b]});
  const zoomFactor = size ? Math.min(bounds.width * .75, bounds.height * .74, 309) / size : 1;
  const rot = signature(selected ?? 0).turn;
  const fade = still ? 1 : reveal;
  const glow = still ? .64 : reveal.interpolate({inputRange:[0,.34,.67,1],outputRange:[0,.52,1,.64]});
  const tint = colors[visible ?? 0];

  // The original full-body take already includes a glance toward the palm.
  // Start it on touch-down. A quick release still opens the destination immediately.
  const glance=()=>{
    if (!ready || !moving || !ambient || expanded || pose.current!=='hold' || seeking.current) return;
    const section=takes.hold[1];
    take.current=section;
    lastFrame.current=section.start+61;
    seeking.current=true;
    player.currentTime=seekTime(lastFrame.current);
  };

  return (
    <View style={styles.container} onLayout={e => {
      const { width, height: h } = e.nativeEvent.layout;
      setBounds({ width, height: h });
      onStage({ width, height: h, y: e.nativeEvent.layout.y });
    }}>
      <Animated.View pointerEvents="box-none" style={[StyleSheet.absoluteFill, {transform:[
        { translateX: Animated.multiply(slide, offset) },
        { translateY: Animated.multiply(inset,-margin*.49) },
        { scale: inset.interpolate({inputRange:[0,1],outputRange:[1,1-margin/Math.max(120,height*.865)]}) },
        { scale: slide.interpolate({ inputRange:[0,1], outputRange:[1,plate ? side.plate / plate : 1] }) },
      ]}]}>
      <Animated.View pointerEvents="none" style={{ position: 'absolute', left, top, width: plate, height, opacity: to(1, .09) }}>
        {!still&&<VideoView player={player} nativeControls={false} surfaceType="textureView" contentFit="contain"
          onFirstFrameRender={() => setFirstFrame(true)} style={StyleSheet.absoluteFill} />}
        {(!firstFrame || !inMotion || still) && <Image source={still && selected !== null ? HELD : READY}
          resizeMode="contain" fadeDuration={0} style={styles.fill} />}
        {reach && plate > 0 && active && !welcoming && !expanded && !idle && !talking &&
          <Hand {...reach} width={plate} height={height} sound={sound} />}
        {!action&&ambient&&active&&!welcoming&&!sleep&&firstFrame&&!still&&<Reflection ref={mirror} layer="soles"
          clip="presentation" width={plate} top={height*.936}/>}
        {action && active && plate>0 && <Moment paused={holding} reflect={ambient} key={action} cue={action} width={plate}
          selected={district} sound={idleSound} done={done} />}
        <Floor cue={action} width={plate} id={visible} beat={pick} active={active && !welcoming && !expanded}
          live={active && !sleep && ambient} amber={idle!==null} />
        {(visible !== null && !viewing) && <Animated.View style={[StyleSheet.absoluteFill,{opacity:glow}]}>
          <Animated.Image source={RIM} fadeDuration={0} resizeMode="stretch"
            style={{position:'absolute',width:plate,height,tintColor:"#FFD493",opacity:.58}} />
          <Image source={require('../../assets/districts/nexus/star.png')} fadeDuration={0}
            style={{position:'absolute',left:plate*.325,top:height*.107,width:plate*.326,height:plate*.326,
              opacity:.047,tintColor:"#FFDCAE"}} />
        </Animated.View>}
      </Animated.View>
      {visible !== null && plate > 0 && ambient && !alongside && featherVisible({ moving, firstFrame, ready, expanded,
        talking, welcoming, surprise:idle!==null }) && (
          <View pointerEvents="box-none" style={{position:'absolute',left,top,width:plate,height}}>
            <Feather key={visible + '-' + plate} plate={plate} size={size} sound={sound} id={visible} />
          </View>
        )}
      {!welcoming && !talking && !expanded && !idle && plate>0 && <Pressable
        accessibilityRole="button" accessibilityLabel={S.roxiCall} onPress={call}
        style={{position:'absolute',left:left+plate*.27,top:top+height*.08,width:plate*.36,height:height*.72}}/>}
      {portrait && (
        // The 960 × 1280 entrance extends the 720 × 1280 body plate by 120px on each side.
        // Keep this layer outside the original portrait so Android cannot clip the wings.
        <View pointerEvents="none" style={{ position: 'absolute', left: left - plate / 6, top,
          width: plate * 4 / 3, height }}>
          {portrait}
        </View>
      )}
      {(visible !== null) && plate > 0 ? (
        <Animated.View style={{
          position: 'absolute', left: left + plate * palm.x - size / 2, top: top + height * palm.y - size / 2,
          width: size, height: size, opacity: fade, transform: [
            { translateX: Animated.add(Animated.multiply(xOffset,to(1,0)),to(0,plate*(.5-palm.x))) },
            { translateY: Animated.add(Animated.multiply(yOffset,to(1,0)),to(0,height*(.5-palm.y))) },

            { rotate: still ? '0deg' : reveal.interpolate({inputRange:[0,.76,1],outputRange:[rot+'deg',(-rot*.12)+'deg','0deg']}) },
            { scale: Animated.multiply(to(1,zoomFactor), still ? 1 :
              reveal.interpolate({inputRange: [0, .8, 1], outputRange: [.32, 1.035, 1]})) },
          ],
        }}>
          <PalmLight id={visible ?? 0} size={size} gold={false} />
          {visible !== null && <Pressable accessibilityRole="button"
            accessibilityLabel={expanded ? S.backToDistricts : S.openNamed(S.districtNames[visible])}
            style={({pressed})=>pressed?{borderRadius:size/2,backgroundColor:'#FFC96B1C',
              boxShadow:'0 1px 16px rgba(250,196,111,.78)'}:undefined}
            onPressIn={glance}
            onPress={({nativeEvent}) => {
              if (ready && moving && !expanded) {
                const p = anchor(track, lastFrame.current);
                const hit = contactPoint(left + p.x * plate, top + p.y * height,
                  size, nativeEvent.locationX, nativeEvent.locationY);
                setContact({...hit, id: visible});
              }
              onObject({x:nativeEvent.pageX-nativeEvent.locationX+size/2,y:nativeEvent.pageY-nativeEvent.locationY+size});
            }} hitSlop={10}>
              <Miniature palm key={visible} size={size} id={visible} live={moving && ambient} interactive={expanded} />
            {!expanded && ready && size>40 && <View pointerEvents="none" style={styles.arrow}>
              <View style={styles.diagonal}/><View style={styles.tip}/>
            </View>}
          </Pressable>}
          {flight && visible === flight.id &&
            <Contact key={flight.seq} size={size} flight={flight} active={moving && !expanded} />}
        </Animated.View>
      ) : null}
      {contact && contact.id === selected && moving && expanded &&
        <View pointerEvents="none" style={{position:'absolute', left:contact.x - size / 2,
          top:contact.y - size / 2, width:size, height:size}}>
          <TapResponse size={size} tint={tint} tactile={sound} />
        </View>}
      </Animated.View>
      {!welcoming && !expanded &&
        <Room id={idle ? null : district} rain={rain} storm={storm} sound={idleSound&&!talking&&!idle} live={active && !sleep && ambient} sleep={sleep}/>}
      {!welcoming&&!expanded&&active&&!reduced&&ambient&&!talking&&<Surface width={bounds.width} height={bounds.height}/>}
      {checking&&!holding&&<CheckIn/>}
      {intro}
      {moving && traveling && flight && flight.id === selected && plate > 0 &&
        <Light key={flight.seq} bounds={bounds} plate={alongside ? side.plate : plate} offset={alongside ? offset : 0} flight={flight} />}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, width: '100%', overflow: 'hidden', isolation: 'isolate', zIndex: 1 },
  arrow:{position:'absolute',right:-2,top:-4,width:21,height:21,borderRadius:11,
    backgroundColor:'#071A1B',borderColor:'#9CE4DB',borderWidth:1,alignItems:'center',justifyContent:'center'},
  diagonal:{width:10,height:1.3,backgroundColor:'#B6F7EF',transform:[{rotate:'-45deg'}]},
  tip:{position:'absolute',right:5,top:5,width:7,height:7,borderTopWidth:1.3,borderRightWidth:1.3,borderColor:'#B6F7EF'},
  fill: { width: '100%', height: '100%', backgroundColor: '#000000' },
});
