import { useExitFade, useFilmBack, type FilmExit } from './useFilmBack';
import { tick } from '../hub/feel';
import { Icon } from '../hub/icons';
import type { Screen } from '../roxi/driver';
import { STUDIO as W } from '../words/studio';
import { StudioPaths } from './StudioPaths';
import { studioTone } from './StudioLight';
import { FocusRing } from './StudioPortal';
import { studioActions, subjectAt, wallCue, type Subject, type WallCue } from './studioActions';
import { Bloom } from './Bloom';
import { useEventListener } from 'expo';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, AppState, BackHandler, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { color, space, type } from '../design/tokens';
import { filmOf, playable } from '../films/library';
import { S } from '../strings';
import { changeFilm, courierOpacity, shouldPlay } from './playback';
import { courier, Miniature, sanctuaryCover } from './Light';
import { marketId, showcases } from './showcase';

const noop=()=>{};
const POSTER = require('../../assets/districts/mercadito.jpg');
// Stills from the same 720px master, at 13.63 s and 5.37 s. A paused
// decoder may still be showing the first frame while it seeks to the tap.
// Keep the sheet and its image bound to the same cue even on a cold start.
const MARKET_ART = {
  mercado: POSTER, district: POSTER,
  moto: require('../../assets/districts/home/moto.webp'),
  zapatos: require('../../assets/districts/home/calzado.webp'),
} as const;
const labels = {
  poster: S.marketStart, playing: S.marketPause, paused: S.marketResume,
  finished: S.marketReplay, error: S.playbackError,
};

type Studio = { at?:WallCue; motion:boolean; tactile:boolean; go:(screen:Screen)=>void };
type Props = { studio?:Studio; fadeExit?:FilmExit; id: number; autoStart: boolean; browsing: boolean; sound: boolean; toggleSound: () => void } & (
  { embedded: true; close?: never; browse?: never } |
  { embedded?: false; close: () => void; browse: () => void }
);
export function DistrictCinema({ id, autoStart, browsing, sound, toggleSound, close, browse, embedded, fadeExit, studio }: Props) {
  const exhibit = showcases[id];
  const shop = id === marketId;
  const sanctuary = exhibit.key === 'santuario';
  const view = useRef<VideoView>(null);
  const fullscreen = useRef(false);
  const portrait = exhibit.key === 'yavayago';
  const canExplore = !!studio && exhibit.key!=='aprender';
  const start = studio?.at?.seconds ?? 0;
  const fromGlass = canExplore && studio?.at !== undefined;
  const direct=useRef(fromGlass);
  const [subject, setSubject] = useState<Subject>(()=>studio?.at?.subject ?? subjectAt(exhibit.key));
  const seen = useRef(subject);
  const [paths, show] = useState(fromGlass);
  const [selected, mark]=useState(fromGlass);
  const [film, send] = useReducer(changeFilm, fromGlass && autoStart && start>0 ? 'paused' : 'poster');
  const [foreground, setForeground] = useState(AppState.currentState === 'active');
  const [options, setOptions] = useState(false);
  const [reduced, setReduced] = useState(true);
  const [landing, setLanding] = useState(false);
  const rider = useRef(new Animated.Value(1)).current;
  const drift = useRef(new Animated.Value(0)).current;
  const [bounds, setBounds] = useState({width: 0, height: 0});
  const width = Math.min(bounds.width, bounds.height * exhibit.aspect);
  const height = width / exhibit.aspect;
  const [ready, setReady] = useState(false);
  const source = useMemo(() => playable(filmOf(exhibit)), [exhibit]);
  const player = useVideoPlayer(source, p => {
    p.muted = true;
    p.loop = false;
    if (fromGlass && autoStart && start>0) p.currentTime=start;
    p.audioMixingMode = 'auto';
    p.timeUpdateEventInterval = .08;
  });
  const {back,exit}=useFilmBack(close ?? noop);
  const visible = film === 'playing' || film === 'paused';
  const running = shouldPlay(film, foreground, browsing || paths);
  const cue = paths ? subject : visible && !landing ? subject : subjectAt(exhibit.key);
  const cover = shop && paths ? MARKET_ART[cue] : POSTER;
  const choices = useMemo(()=>canExplore?studioActions(exhibit.key,cue):[],[canExplore,exhibit.key,cue]);
  const caption = cue==='moto'?W.bike:cue==='zapatos'?W.shoes:exhibit.title;
  const edge = studioTone(exhibit.key,cue);
  const openPaths = () => {
    if (browsing || !foreground || !studio) return;
    if (studio.tactile && studio.motion) tick();
    if (shop) {
      seen.current=visible && ready && !landing ? wallCue(exhibit.key,player).subject : 'mercado';
      setSubject(seen.current);
    }
    direct.current=false;mark(true);
    setOptions(false);show(true);
  };

  useEffect(()=>{if(browsing || !foreground || !paths) mark(false);},[browsing,foreground,paths]);
  useExitFade(player,browsing||!foreground?undefined:embedded?fadeExit:exit);
  useEventListener(player, 'statusChange', ({ status }) => {
    if (status === 'error') send('error');
  });
  useEventListener(player, 'playToEnd', () => {
    send('ended');
    if (embedded && fullscreen.current) void view.current?.exitFullscreen().catch(() => undefined);
  });
  useEventListener(player, 'timeUpdate', ({ currentTime }) => {
    if (portrait) rider.setValue(courierOpacity(currentTime, player.duration));
    // Meet the matching poster at the fade, without ever exposing the next district.
    if (!shop) return;
    if (studio && !paths && visible) {
      const next=subjectAt(exhibit.key,currentTime,player.duration);
      if (seen.current!==next) {seen.current=next;setSubject(next);}
    }
    if (player.duration > 1 && currentTime >= player.duration - .78) setLanding(true);
    else if (currentTime < 1) setLanding(false);
  });

  useEffect(() => {
    let active = true;
    if (player.status === 'error') send('error');
    const app = AppState.addEventListener('change', s => setForeground(s === 'active'));
    const motion = AccessibilityInfo.addEventListener('reduceMotionChanged', reduced => {
      setReduced(reduced);
      if (reduced) { active = false; send('pause'); }
    });
    if (autoStart) {
      void AccessibilityInfo.isReduceMotionEnabled().then(reduced => {
        if (active) setReduced(reduced);
        if (active && !reduced && !fromGlass) send('autoplay');
      }).catch(() => undefined);
    }
    return () => { active = false; app.remove(); motion.remove(); };
  }, [player, autoStart, fromGlass]);

  useEffect(() => {
    if (embedded) {
      if (browsing) send('pause');
      return;
    }
    if (browsing || !close) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (paths && !direct.current) show(false);
      else if (options) setOptions(false);
      else back();
      return true;
    });
    return () => subscription.remove();
  }, [back, close, paths, options, browsing, embedded]);

  useEffect(() => {
    if (paths || visible || reduced || !foreground || browsing || portrait || sanctuary) { drift.setValue(0); return; }
    const to = (toValue: number) => Animated.timing(drift, {
      toValue, duration: 2450, easing: Easing.inOut(Easing.sin), useNativeDriver: true, isInteraction: false,
    });
    const loop = Animated.loop(Animated.sequence([to(-5), to(0)]));
    loop.start();
    return () => loop.stop();
  }, [paths, visible, foreground, browsing, reduced, drift, portrait, sanctuary]);

  useLayoutEffect(() => {
    player.muted = !sound || !running;
    if (running) player.play();
    else player.pause();
  }, [player, running, sound]);

  useLayoutEffect(() => () => { player.muted = true; player.pause(); }, [player]);

  function toggle() {
    if (!visible) {
      setLanding(false);
      seen.current=subjectAt(exhibit.key);setSubject(seen.current);
      rider.setValue(1);
      player.currentTime = 0;
    }
    send('toggle');
    setOptions(false);
  }

  const expand = () => {
    if (!visible) toggle();
    void view.current?.enterFullscreen().catch(() => setOptions(true));
  };

  return (
    <View style={styles.scene}>
      {!embedded && <View style={styles.heading}>
        <Pressable accessibilityRole="button" accessibilityLabel={S.backToDistricts} onPress={back} style={styles.control}>
          <Text style={styles.symbol}>‹</Text>
        </Pressable>
        <Text accessibilityRole="header" style={styles.title} adjustsFontSizeToFit numberOfLines={1}>{exhibit.title}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={S.options} accessibilityState={{expanded: options}}
          onPress={() => {show(false);setOptions(v => !v);}} style={styles.control}><Text style={styles.symbol}>···</Text></Pressable>
      </View>}
      <View style={styles.viewport}
        onLayout={({nativeEvent: {layout}}) => setBounds({width: layout.width, height: layout.height})}>
        <Pressable style={[styles.frame, { width, height }]} disabled={browsing || (!canExplore && ((sanctuary && film === 'error') || (!shop && !sanctuary && !visible)))}
          onPress={canExplore ? (paths ? ()=>show(false) : openPaths) : shop ? browse : toggle} accessibilityRole="button"
          accessibilityLabel={canExplore ? (paths ? S.close : W.choices(caption)) : shop ? S.enterMarket : labels[film]}>
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <VideoView ref={view} player={player} contentFit="contain" surfaceType="textureView"
              onFullscreenEnter={() => { fullscreen.current = true; }}
              onFullscreenExit={() => {
                fullscreen.current = false;
                if (!embedded) return;
                if (!player.playing) send('pause');
                else if (film === 'paused') send('toggle');
              }}
              onFirstFrameRender={() => setReady(true)} nativeControls={false} style={StyleSheet.absoluteFill} />
          </View>
          {/* Always keep the full rider decoded. Explicit dimensions override
              the original JPEG dimensions on Android, even on a replay. */}
          {portrait && <Animated.View pointerEvents="none" style={[styles.poster,{opacity:visible && ready ? rider : 1}]}>
            <Animated.Image resizeMode="contain" fadeDuration={0} source={courier} style={styles.rider} />
          </Animated.View>}
          {sanctuary && (!visible || !ready) && (
            <Animated.Image pointerEvents="none" source={sanctuaryCover} resizeMode="contain" fadeDuration={0}
              style={[StyleSheet.absoluteFill,{width:'100%',height:'100%'}]} />
          )}
          {!portrait && !sanctuary && (!visible || !ready || landing || (shop && paths)) && (
            <Animated.View pointerEvents={shop || canExplore ? 'none' : 'box-none'} style={styles.poster}>
              <Animated.View style={[styles.art, {transform: [{translateY: drift}]}]}>
                {shop ? <Animated.Image key={cover} resizeMode="contain" fadeDuration={0} source={cover}
                  style={styles.art} /> :
                  width > 0 && <Miniature id={id} size={width * .87} interactive={!visible && !canExplore} />}
              </Animated.View>
            </Animated.View>
          )}
          {!sanctuary && <Bloom id={id} width={width} height={height} run={running && ready && !reduced}/>}
          {paths && selected && studio?.motion && foreground && !browsing && width>0 && <FocusRing size={Math.min(width,height)*.83} tone={edge}/>}
        </Pressable>
      </View>
      {paths && studio ? <StudioPaths actions={choices} go={studio.go} close={()=>show(false)}
        edge={edge} motion={studio.motion} title={cue==='moto'||cue==='zapatos'?caption:W.question}/> :
      <View style={[styles.row, embedded && styles.inlineBar]}>
      {canExplore && !options ? <View style={styles.exploreBar}>
        {film!=='error' && <Pressable accessibilityRole="button" accessibilityLabel={labels[film]} onPress={toggle} style={styles.transportButton}>
          <Icon name={film==='playing'?'pause':'play'} tint={color.metal} size={20}/>
        </Pressable>}
        <Pressable testID="studio-choices" accessibilityRole="button" onPress={openPaths}
          accessibilityLabel={W.choices(exhibit.title)} style={({pressed})=>[styles.explore,pressed&&{opacity:.6}]}>
          <Text style={styles.exploreText} numberOfLines={1} adjustsFontSizeToFit>{W.explore(caption)}</Text>
          <Icon name="next" tint={edge} size={17}/>
        </Pressable>
        <Pressable accessibilityRole="switch" accessibilityState={{checked:sound}} accessibilityLabel={sound?S.soundOff:S.soundOn}
          onPress={toggleSound} style={styles.transportButton}>
          <Icon name={sound?'hear':'silent'} tint={color.metal} size={20}/>
        </Pressable>
      </View> :
      film === 'error' ? <Text style={styles.copy}>{S.playbackError}</Text> :
        (embedded || options || !visible || film === 'paused') && <View style={embedded ? styles.inlineControls : styles.transport}>
          <Pressable accessibilityRole="button" disabled={embedded && browsing} onPress={toggle} style={styles.control}>
            <Text numberOfLines={1} adjustsFontSizeToFit style={styles.copy}>{labels[film]}</Text>
          </Pressable>
          <Pressable accessibilityRole="switch" accessibilityState={{ checked: sound }}
            accessibilityLabel={sound ? S.soundOff : S.soundOn}
            onPress={toggleSound} style={styles.control}>
            <View style={[styles.dot, sound && styles.on]} />
            <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.copy, sound && styles.gold]}>{S.sound}</Text>
          </Pressable>
          {embedded && <Pressable accessibilityRole="button" accessibilityLabel={S.miradorExpand}
            disabled={browsing} onPress={expand} style={styles.control}>
            <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.copy,styles.gold]}>{S.enlargeFilm}</Text>
          </Pressable>}
        </View>}
      </View>}
      {canExplore && !paths && !options && film==='error' && <Text style={styles.copy}>{S.playbackError}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  exploreBar:{width:'100%',paddingHorizontal:14,gap:6,flexDirection:'row',alignItems:'center',justifyContent:'center'},
  explore:{flexShrink:1,flexDirection:'row',justifyContent:'center',alignItems:'center',gap:8,minHeight:48,paddingHorizontal:12},
  exploreText:{fontSize:16,fontWeight:'500',flexShrink:1,color:'#F6DFC0'},
  transportButton:{minWidth:48,minHeight:48,alignItems:'center',justifyContent:'center'},
  scene: { flex: 1, width: '100%', maxWidth: 640, alignSelf: 'center', justifyContent: 'center', alignItems: 'center' },
  heading: { width: '100%', justifyContent: 'space-between', paddingHorizontal: space[3], flexDirection: 'row', alignItems: 'center', gap: space[4], marginBottom: space[2] },
  title: { flexShrink: 1, fontFamily: 'serif', color: color.metal, fontSize: 31, letterSpacing: 1 },
  symbol: { color: color.metal, fontSize: 30 },
  viewport: { flex: 1, width: '100%', alignItems: 'center', justifyContent: 'center' },
  frame: { overflow: 'hidden', backgroundColor: color.void },
  inlineBar: { height:54, backgroundColor:'#090909', borderTopColor:'#BC945640', borderTopWidth:StyleSheet.hairlineWidth },
  inlineControls: { width:'100%', flexDirection:'row', alignItems:'center', justifyContent:'space-evenly', paddingHorizontal:6 },
  row: { width: '100%', minHeight: 52, alignItems: 'center', justifyContent: 'center' },
  art: { width: '100%', height: '100%', alignItems: 'center', justifyContent: 'center' },
  poster: { position:'absolute',left:0,right:0,top:0,bottom:0, alignItems: 'center', justifyContent: 'center', backgroundColor: color.void },
  rider: {width:'94%',height:'94%' },
  transport: { width: '100%', paddingHorizontal: space[5], flexDirection: 'row', alignItems: 'center', justifyContent: 'space-evenly', gap: space[3] },
  control: { flexShrink: 1, minWidth: 48, minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space[2] },
  copy: { fontSize: type.pill, color: color.text },
  dot: { borderRadius: 5, width: 9, height: 9, borderColor: color.metal, borderWidth: 1 },
  on: { backgroundColor: color.metal },
  gold: { color: color.metal },
});
