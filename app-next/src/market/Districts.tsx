import { useCallback, useEffect, useLayoutEffect, useReducer, useRef, useState, type ReactNode } from 'react';
import {
  Animated, useWindowDimensions, BackHandler, Easing, Linking, Pressable, ScrollView, StyleSheet, Switch, Text, View,
} from 'react-native';
import Reanimated, { useAnimatedStyle } from 'react-native-reanimated';
import { buttonHeight, edgeInset, homeBar, type Shortcut } from './homeBar';
import type { ShopItem } from '../shop/paging';
import { Showroom } from './Showroom';
import { Presencia, presenceAvailable } from './Presencia';
import { Options, useQuality } from './Options';
import { mayIdle } from './idle';
import { stageMode, voiceIntent } from './performance';
import { useWeather } from './Weather';
import { Exhibition, Invitation } from './Exhibition';
import { roomRequest, type Exhibit } from './roomLogic';
import { Atlas, usePlace } from './Atlas';
import * as WebBrowser from 'expo-web-browser';
import { SERVER_URL } from '../../../mobile/src/core/env';
import { useRoxi } from '../../../mobile/src/roxi/voice-context';
import { color, radius, space } from '../design/tokens';
import { S } from '../strings';
import { createDirector } from './gesture';
import { useDriver } from '../roxi/useDriver';
import { driver } from '../roxi/driver';
import { AskLine } from '../ask/AskLine';
import { Icon } from '../hub/icons';
import { Report } from '../hub/Report';
import { H, TOOLS } from '../words/hubs';
import { SAFETY } from '../words/safety';
import { districtPath } from './pages';
import { homeLayout, scene, type Arrival, type Entrance } from './continuity';
import { Miniature } from './Light';
import { DistrictRail } from './DistrictRail';
import { DistrictCinema } from './Mercadito';
import { focusDistrict, marketId, showcases, type Focus } from './showcase';
import { Guardian } from './Guardian';
import { Obsidiana } from './Obsidiana';
import { RoxiPhotoButton } from '../roxi/PhotoButton';
import { ROXI_WHATSAPP } from '../roxi/whatsapp';
import {protectedPlayback,type Viewing} from './audience';
import { useIdle, type Scene } from './useIdle';
import { useReturn } from './useReturn';
import { handoffMs, stageSound } from './playback';
import {ObsidianGlass,type Pane} from './ObsidianGlass';
import { Mirador } from './Mirador';
import { useScreenChoice } from './useScreenChoice';
import type { Reach } from './GlassEntrance';
import type { StageBox } from './glass';
import { Presenter } from './Presenter';

type Props = {
  sound: boolean;
  setSound: (enabled: boolean) => void;
  arrival: Arrival;
  reduced: boolean;
  foreground: boolean;
  reader: boolean;
  google: ReactNode;
  greet: () => void;
  finish: () => void;
  interrupt: () => void;
  /** Roxi's daily greeting is playing: the screen waits to speak. */
  speaking: boolean;
  restart: () => void;
  replay: (film: Exclude<Entrance, 'opening'>) => void;
  browse: () => void;
};

function VoiceStatus({ reduced }: { reduced: boolean }) {
  const { state, level, muted, lines, note, phase } = useRoxi();
  const { doing } = useDriver();
  const line = lines.at(-1);
  // What she just said can be reported without leaving the conversation (Google Play, AI-generated content).
  const [flagged, setFlagged] = useState<string | null>(null);
  const said = !note && !doing && !muted && phase === 'live' && line?.who === 'roxi' ? line.text : null;
  const glow = useAnimatedStyle(() => ({
    opacity: reduced || muted ? .55 : .42 + level.value * .58,
    transform: [{scaleX: reduced || muted ? 1 : 1 + level.value * 1.41}],
    backgroundColor: state.value === 3 ? '#F4D18D' : '#77E9EB',
  }));
  return (
    <View style={styles.feedback}>
      <Reanimated.View style={[styles.signal, glow]} />
      <Text style={styles.status} numberOfLines={3} accessibilityLiveRegion="polite">
        {note ?? doing ?? (phase === 'starting' ? S.connecting : muted ? S.muted :
          line && line.who !== 'you' ? line.text : S.listening)}
      </Text>
      {said && <Pressable accessibilityRole="button" accessibilityLabel={SAFETY.flagRoxi} hitSlop={{top:4,bottom:10,left:20,right:20}} onPress={() => setFlagged(said)} style={styles.flag}>
        <Icon name="flag" size={15} weight={1.7} tint={color.textSecondary} /><Text style={styles.label}>{SAFETY.report}</Text>
      </Pressable>}
      {flagged && <Report kind="roxi" id="roxi" quote={flagged} onClose={() => setFlagged(null)} />}
    </View>
  );
}

const scenes:[Scene,string][]=[
  ['check','Tocá dos veces'],['hombro','En mi hombro'],['temporal','Corazón en la lluvia'],['fuga','La moto se escapa'],
  ['foto','La foto'],['noche','Medianoche'],['luz','A oscuras'],['hurto','El Guardián travieso'],['vaho','Cristal empañado'],['bota','Las botas'],
  ['bond','El vínculo'],['butterfly','Mariposa'],['seat','Un descanso'],['heart','Corazón de luz'],
  ['rain','Bajo la lluvia'],['orbit','Órbita'],['world','En su mano'],['quill','La pluma'],
  ['eclipse','Eclipse'],['stars','Estrellas'],['thanks','Latido'],['clock','La hora'],
];
export function Districts({ reader, sound, setSound, arrival, reduced, foreground, google, greet, finish, interrupt, restart, replay, browse, speaking }: Props) {
  const [panel,setPanel]=useState<'atlas'|'options'|'presencia'|'vitrina'|'exhibit'|null>(null);
  const [feature,offer]=useState<{account:string;request:Exhibit}|null>(null);
  const profile=usePlace();
  const leave = useCallback(() => {setPanel(null);offer(null);}, []);
  useEffect(()=>{if(panel==='exhibit'&&feature?.account!==profile.account)leave();},[panel,feature,profile.account,leave]);
  const [direct] = useState(createDirector);
  const { screen } = useDriver();
  const voice = useRoxi();
  const [{ id: selected, phase }, dispatch] = useReducer(focusDistrict, {id: marketId, phase: 'hand'} as Focus);
  const cinema = phase === 'film';
  const expanded = phase !== 'hand';
  const cancel = useCallback(() => dispatch({type: 'cancel'}), []);
  const [grid, setGrid] = useState(false);
  const [gallery,showScenes]=useState(false);
  // The screen plays with sound; muting it is the member's choice and holds across districts until they unmute.
  const [screenMuted, setScreenMuted] = useState(false);
  const [screenAudio, reserveScreenAudio] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const {calling, hand} = scene(voice.phase, selected);
  const {replaying, live: homeReady} = homeLayout(arrival);
  const opening = !homeReady;
  const obsidiana = arrival === 'obsidiana';
  const [awake, setAwake] = useState(false);
  const railEnabled = !replaying || obsidiana;
  const railLit = !replaying || (obsidiana && awake);
  const mode=stageMode(panel,foreground,!!screen||grid||cinema);
  const available=mode.home;
  const quality=useQuality(reduced,available&&!opening&&!calling&&!expanded);
  const still=quality.still;
  const weather=useWeather(profile.account,profile.place?.code,foreground&&!still&&quality.ambient&&!opening&&!screen&&!calling&&(available||panel==='options'));
  const canEnter=presenceAvailable&&!still;
  useEffect(()=>{if(!canEnter&&panel==='presencia')leave();},[canEnter,panel,leave]);
  const live = available && !opening && quality.ambient && !calling;
  const [stage,setStage] = useState<StageBox>({width:0,height:0,y:0});
  const [total,setTotal] = useState(0);
  const [reach,setReach] = useState<Reach | null>(null);
  const [settled,setSettled] = useState<number | null>(null);
  const [hidden,setHidden] = useState(false);
  const [wide,setWide] = useState(false);
  const [all,setAll] = useState(true);
  const [performed,setPerformed] = useState(false);
  useEffect(()=>{if(!grid||still||reader)showScenes(false);},[grid,still,reader]);
  const [sceneChoice,chooseScene]=useState<Scene>('bond');
  const [encounter,requestEncounter]=useState(0);
  const [watching,setWatching]=useState<Viewing>('off');
  // Keep the previous decoder alive just long enough to fade. A new tap
  // replaces the pending destination. A backgrounded film is never held.
  const [reel, setReel] = useState({id:selected, general:all});
  const leaving = reel.id !== selected || reel.general !== all;
  const fading = leaving && reel.id !== null && watching === 'playing' && foreground && !calling && !screen;
  useLayoutEffect(() => {
    if (!leaving) return;
    const commit = () => setReel({id:selected, general:all});
    if (!fading) { commit(); return; }
    const wait = setTimeout(commit, handoffMs);
    return () => clearTimeout(wait);
  }, [leaving, fading, selected, all]);
  const screenChoice = useScreenChoice();
  // Not shown until the phone has said whether the member turned the screen off: no reach that is then taken back.
  const mounted = !opening && !hidden && screenChoice.off === false && selected !== null && !expanded;
  const alongside = mounted && !calling;
  const visible = alongside && !screen && !grid && !panel && stage.height > 0 && total > 0;
  const dock = grid && mounted && screenAudio && total >= 500;
  const showScreen = visible || dock;
  const immersive = visible && wide;
  const eligible=mayIdle({home:available,opening,expanded,calling,speaking,notice:!!notice,
    watching:immersive,still,reader});
  const watchingFilm=protectedPlayback(watching,visible,immersive);
  const {idle,reset,touches,done,knock,holding}=useIdle(eligible,encounter,sceneChoice,watchingFilm);
  const quiet=idle!==null;
  const screenLight=useRef(new Animated.Value(1)).current;
  useEffect(()=>{
    const dim=Animated.timing(screenLight,{toValue:quiet?0:1,
      duration:still?0:quiet?320:380,useNativeDriver:true});
    dim.start();
    return ()=>dim.stop();
  },[screenLight,quiet,idle,still]);
  useEffect(() => {
    if (!visible) setWide(false);
    if (arrival !== 'obsidiana') setAwake(false);
    if (arrival === 'guardian' || arrival === 'obsidiana' || arrival === 'opening') { setPerformed(false); setHidden(false); }
  },[visible,arrival]);
  const performedOnce = useCallback(() => setPerformed(true),[]);
  const pane=useRef<Pane|null>(null);
  const rememberPane=useCallback((box:Pane)=>{pane.current=box;},[]);
  const [glass,castGlass]=useState<{closing:boolean;box:Pane}|null>(null);
  const doneGlass=useCallback(()=>castGlass(null),[]);
  const mayCast=live&&!still&&!reader&&!expanded&&!immersive;
  const previousQuiet=useRef(quiet);
  useEffect(()=>{
    const changed=previousQuiet.current!==quiet;
    previousQuiet.current=quiet;
    if(!mayCast||!mounted){pane.current=null;if(!mayCast)castGlass(null);return;}
    if(changed&&pane.current&&visible)castGlass({closing:quiet,box:pane.current});
    else if(!quiet)castGlass(null);
  },[quiet,mayCast,mounted,visible,selected,stage]);
  const dismiss = useCallback(() => {
    if(mayCast&&visible&&pane.current&&!quiet)castGlass({closing:true,box:pane.current});
    setWide(false);setHidden(true);
  },[mayCast,visible,quiet]);
  // "Apagar pantalla": off until the member turns it on again, remembered on the phone. Back only puts it away (dismiss).
  const turnOff = useCallback(() => {dismiss(); screenChoice.turnOff();},[dismiss,screenChoice.turnOff]);
  const turnOn = useCallback(() => {setPerformed(false); setHidden(false); screenChoice.turnOn();},[screenChoice.turnOn]);
  const [origin, setOrigin] = useState<number | null>(1 / 6);
  const [pick, setPick] = useState(0);
  const restore = useCallback((id: number) => {
    setOrigin(null);
    setAll(false);
    dispatch({type: 'resume', id});
  }, []);
  const remember = useReturn(restore);
  const controls = useRef(new Animated.Value(1)).current;
  const toggleSound = () => { if (sound && !opening) interrupt(); setSound(!sound); };
  const present=(target:'atlas'|'roxi'|'options'|'presencia'|'vitrina'|'exhibit')=>{
    if(target==='presencia'&&!canEnter)target='roxi';
    interrupt();reset();remember.interact();setNotice(null);setWide(false);
    if(target==='roxi'){
      setPanel(null);
      setWatching('off');
      chooseScene('bond');
      if(!still&&!reader)requestEncounter(value=>value+1);
      return;
    }
    setPanel(target);
  };
  const showExhibit=(request:Exhibit)=>{
    setGrid(false);cancel();offer({account:profile.account,request});present('exhibit');
  };
  // Only a new, complete request in a voice session can change the scene.
  const heard=useRef<number|null>(null);
  const last=voice.lines.at(-1);
  useEffect(()=>{
    if(!last||last.id===heard.current)return;
    heard.current=last.id;
    if(last.who!=='you'||!calling||!available||opening)return;
    const find=roomRequest(last.text);
    if(find){voice.end();showExhibit(find);return;}
    const target=voiceIntent(last.text);
    if(!target)return;
    voice.end();
    if(target==='mirador'){
      if(selected===null)dispatch({type:'resume',id:marketId});
      if(hidden||screenChoice.off)turnOn();
      setWide(true);
    }else present(target);
  },[last,calling,available,opening,selected,hidden,screenChoice.off,voice.end]);
  // A final Android Back can leave the Activity cached. Replay only on
  // returning from that explicit exit, never on a lock, call or app switch.
  const exiting=useRef(false);
  const cachedExit=useRef(false);
  useLayoutEffect(() => {
    if (!foreground && exiting.current) {
      exiting.current = false;
      cachedExit.current = true;
    } else if (foreground && cachedExit.current) {
      cachedExit.current = false;
      if (!reader && !still && !opening && !calling && !expanded) restart();
    }
  }, [foreground, reader, still, opening, calling, expanded, restart]);
  const back = useCallback(() => {
    if (arrival === 'pending') return true;
    if (arrival === 'opening') { interrupt(); return true; }
    if (screen || cinema || panel==='presencia' || panel==='vitrina') return false;
    if (panel) {leave();return true;}
    if (grid) {if(gallery)showScenes(false);else setGrid(false);return true;}
    reset();
    remember.interact();
    if (quiet) return true;
    if (immersive) setWide(false);
    else if (calling) voice.end();
    else if (opening) interrupt();
    else if (expanded) cancel();
    else if (visible && settled !== null) dismiss();
    else if (selected !== null) dispatch({type: 'lower'});
    else {exiting.current=true;return false;}
    return true;
  }, [arrival, panel, quiet, leave, screen, cinema, grid, gallery, calling, voice.end, opening, interrupt, expanded, cancel, selected, reset, remember.interact, immersive, visible, settled, dismiss]);

  useEffect(() => {
    if (cinema || screen) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', back);
    return () => subscription.remove();
  }, [back, cinema, grid, screen]);

  useEffect(() => {
    const fade = Animated.timing(controls, { toValue: railLit ? 1 : railEnabled ? .68 : 0,
      duration: reduced ? 0 : railLit ? 320 : 140, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    fade.start();
    return () => fade.stop();
  }, [railLit, railEnabled, reduced, controls]);

  useEffect(() => {
    if (!voice.note || calling) { setNotice(null); return; }
    setNotice(voice.note);
  }, [voice.note, calling]);

  useEffect(() => {
    if (!notice) return;
    const clear = setTimeout(() => setNotice(null), 6500);
    return () => clearTimeout(clear);
  }, [notice]);
  // A second tap can precede the catch. Presenter only zooms once that object's flight ends.
  const enlarged = useCallback((id: number) => {
    if (!calling && !opening && available) dispatch({type: 'arrived', id});
  }, [calling, opening, available]);

  const choose = (id: number, source: number | null = null, film = false) => {
    reset();
    remember.interact();
    setAll(false);
    if (selected !== id) {
      setHidden(false);
      setOrigin(source);
      setPick(n => n + 1);
    }
    interrupt();
    setNotice(null);
    setGrid(false);
    // The default selection has not landed yet. A first tap during the film presents it.
    if (obsidiana && !film) dispatch({type: 'resume', id});
    else dispatch({type: 'pick', id});
  };
  const call = () => {
    interrupt();
    cancel();
    setNotice(null);
    if (calling) voice.end();
    else if (voice.phase === 'unsupported' || google) setNotice(google ? S.signIn : S.unavailable);
    else void voice.start();
  };
  // The district's full page: a screen of this app when there is one, else its page on the website.
  const open = (id: number) => {
    interrupt();
    const path = districtPath(showcases[id]!.key);
    if (!path) return;
    reset();
    remember.opened(id);
    if (selected !== id && !cinema) {
      setOrigin(null);
      dispatch({type: 'resume', id});
    }
    if (!driver.go(path)) void WebBrowser.openBrowserAsync(`${SERVER_URL}${path}`);
  };
  // Leave the vitrina mounted under the shop modal so Back restores the exact search and pair.
  const visit = (id:number,item?:ShopItem,query='') => {
    if (screen || calling || !foreground) return;
    if (!item && (id!==marketId || !query.trim())) { open(id);return; }
    interrupt();reset();remember.opened(id);restore(id);
    if (!item) { driver.show({kind:'shop',query:query.trim()});return; }
    if (!driver.go(item.path)) void WebBrowser.openBrowserAsync(SERVER_URL+item.path);
  };
  const primary = () => {
    if (calling) return call();
    interrupt();
    if (opening) return;
    if (expanded) return cancel();
    if (selected !== null) return open(selected);
    setGrid(true);
  };
  const {width:windowWidth,height:windowHeight,fontScale}=useWindowDimensions();
  const rows=homeBar(stage.width || Math.min(windowWidth,640),fontScale,selected!==null);
  const screenOn = !hidden && screenChoice.off === false;
  const shortcuts:Record<Shortcut,{title:string;brief:string;press:()=>void}>={
    districts:{title:S.districts,brief:S.districts,press:()=>{interrupt();cancel();setGrid(true);}},
    atlas:{title:S.atlas,brief:S.atlas,press:()=>present('atlas')},
    fiado:{title:TOOLS.fiado!.title,brief:H.fiadoShort,press:()=>{interrupt();driver.show({kind:'fiado'});}},
    screen:{title:screenOn ? S.miradorHide : S.miradorOpen,brief:'Mirador',press:()=>{
      if (obsidiana) interrupt();
      if (screenOn) turnOff(); else turnOn();
    }},
    film:{title:S.cinema,brief:S.cinemaShort,press:()=>{if(selected!==null)choose(selected, null, true);}},
  };
  const label = replaying ? S.skip : expanded ? S.backToDistricts : selected === null ? S.districts : S.openNamed(S.districtNames[selected]!);

  return (
    <View style={styles.scene} {...touches} onLayout={e => setTotal(e.nativeEvent.layout.height)}
      onTouchStart={() => { exiting.current=false; remember.interact(); touches.onTouchStart(); }}>
      <View style={[styles.scene,!!panel && {opacity:0}]} pointerEvents={mode.hidden || immersive ? 'none' : 'auto'}
        accessibilityElementsHidden={mode.hidden || immersive}
        importantForAccessibility={mode.hidden || immersive ? 'no-hide-descendants' : 'auto'}>
        <View style={styles.header}>
          {google ?? <Pressable accessibilityRole="button" accessibilityLabel={TOOLS.sell!.title} hitSlop={6} style={({pressed})=>[styles.sell,pressed&&styles.down]}
            onPress={()=>{interrupt();driver.show({kind:'sell',fields:{}});}}>
            <Icon name="plus" size={17} weight={2.2} tint="#1A1206" /><Text style={styles.sellText} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.15}>{H.sellShort}</Text>
          </Pressable>}
          {!google && <View pointerEvents="none" style={styles.title}>
            <Text numberOfLines={1} adjustsFontSizeToFit style={styles.brand} maxFontSizeMultiplier={1.1}>YAVAYA</Text>
          </View>}
          <Pressable accessibilityRole="switch" accessibilityLabel={S.sound}
            accessibilityState={{ checked: sound }} style={({pressed}) => [styles.sound, pressed && styles.down]} onPress={toggleSound}>
            <View style={[styles.speaker, sound && styles.audible]}>
              <Icon name={sound ? 'hear' : 'silent'} size={24} weight={1.8} tint={sound ? '#F7D59A' : '#C2C7D0'}/>
            </View>
          </Pressable>
        </View>
        {google && windowHeight >= 650 && <View pointerEvents="none" style={styles.guestTitle}>
          <Text numberOfLines={1} adjustsFontSizeToFit style={styles.brand} maxFontSizeMultiplier={1.1}>YAVAYA</Text>
        </View>}
        {!calling && !notice && <View style={styles.ask} pointerEvents={expanded?'none':'auto'}
          importantForAccessibility={expanded?'no-hide-descendants':'auto'}>
          <AskLine short={windowWidth < 340 || windowHeight < 650 || fontScale > 1.25 || reader}
            onPress={() => {
              interrupt();
              driver.show({kind:'tool',district:'mercado',tool:'ask'});
            }} />
        </View>}
        {panel==='presencia'||panel==='vitrina'||panel==='exhibit' ? <View style={{flex:1}}/> : <Presenter reach={visible && !immersive && !leaving && !still ? reach : null} sharing={visible && !immersive && watching==='playing' && !reader && !speaking && !notice} storm={!!weather.sample?.storm} rain={weather.rain} key={still?'still':'animated'} ambient={quality.ambient} alongside={alongside} onStage={setStage} settled={setSettled} direct={direct} holding={holding} idle={idle} district={selected} idleSound={sound} done={done} origin={origin} pick={pick} active={available && !opening && !immersive}
          selected={opening || quiet ? null : hand} sound={stageSound(sound && !speaking,calling,screenAudio,visible)} reduced={still}
          talking={calling} response={voice.lines.at(-1)?.id ?? 0} expanded={expanded}
          onExpanded={enlarged}
          onObject={() => { if (selected !== null) choose(selected); }}
          intro={obsidiana ? <Obsidiana active={arrival === 'obsidiana' && available && !calling} sound={sound}
            awaken={() => setAwake(true)} finish={finish} skip={interrupt} /> : undefined}
          portrait={arrival === 'guardian' ? <Guardian active={available} sound={sound} greet={greet} finish={finish} />
            : arrival === 'pending' ? <View style={[StyleSheet.absoluteFill, styles.black]} /> : undefined}
        />}
        <View style={styles.space}>
          {calling ? <VoiceStatus reduced={reduced} /> :
          notice ? <View style={styles.feedback}>
            <Text accessibilityLiveRegion="polite" adjustsFontSizeToFit numberOfLines={4} style={styles.status}>{notice}</Text>
            <View style={styles.divider}>
              {/* When the call cannot start here, Roxi still answers on WhatsApp, without the app or an account. */}
              <Pressable onPress={() => void Linking.openURL(ROXI_WHATSAPP)} accessibilityRole="link" style={styles.listButton}>
                <Text style={styles.navigation}>{S.roxiWhatsApp}  ›</Text>
              </Pressable>
              <Pressable onPress={() => setNotice(null)} accessibilityRole="button" style={styles.cancel}>
                <Text style={styles.navigation}>{S.close}</Text>
              </Pressable>
            </View>
          </View> :
          <Animated.View pointerEvents={railEnabled ? 'auto' : 'none'} accessibilityElementsHidden={!railEnabled}
            importantForAccessibility={railEnabled ? 'auto' : 'no-hide-descendants'}
            style={{ opacity: controls, transform:[{translateY:controls.interpolate({inputRange:[0,1],outputRange:[12,0]})}] }}>
            <Invitation key={profile.account} account={profile.account} offer={showExhibit}
              visible={available&&!opening&&!quiet&&!expanded&&!immersive&&windowHeight>=580}/>
            {rows.map(row=><View key={row[0].key} style={styles.shortcuts}>
              {row.map(({key,weight,short},index)=>{
                const {title,brief,press}=shortcuts[key];
                return <Pressable key={key} accessibilityRole={key==='screen'?'switch':'button'}
                  accessibilityState={key==='screen'?{checked:screenOn}:undefined}
                  accessibilityLabel={key==='screen'?brief:title} onPress={press}
                  style={({pressed})=>[styles.shortcut,{flex:weight},pressed&&styles.down]}>
                  {index>0&&<View pointerEvents="none" style={styles.separator}/>}
                  {key==='screen'&&<View pointerEvents="none" style={[styles.power,!screenOn && styles.off]}><View style={[styles.stem,!screenOn && styles.offStem]}/></View>}
                  {key==='film'&&<View pointerEvents="none" style={styles.play}/>}
                  <Text style={[styles.shortcutText,key==='screen' && screenOn && styles.enabled]} numberOfLines={1} adjustsFontSizeToFit>{short||key==='fiado'||key==='screen'?brief:title}</Text>
                </Pressable>;
              })}
            </View>)}
            <DistrictRail selected={selected} live={(live && !quiet) || (obsidiana && awake && available && quality.ambient)} choose={choose} open={open} activity={reset} />
          </Animated.View>}
        </View>
        <View style={styles.actions}>
          {calling ? <>
            <RoxiPhotoButton style={styles.mic} textStyle={styles.navigation} />
            {voice.phase === 'live' && (
              <Pressable style={styles.mic} accessibilityRole="button" onPress={() => voice.setMuted(!voice.muted)}>
                <Text style={styles.navigation} numberOfLines={1} adjustsFontSizeToFit>{voice.muted ? S.unmute : S.mute}</Text>
              </Pressable>
            )}
            <Pressable accessibilityRole="button" style={styles.action} onPress={call}>
              <Text style={styles.actionText}>{S.endCall}</Text>
            </Pressable>
          </> : <>
            <Pressable onPress={call} accessibilityRole="button" accessibilityLabel={S.roxiCall} style={({pressed}) => [styles.call, pressed && styles.down]}>
              <Icon name="phone" size={17} tint="#F6D79E" weight={1.9}/>
              <Text style={styles.navigation} adjustsFontSizeToFit numberOfLines={1} maxFontSizeMultiplier={1.2}>{S.roxiName}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" style={({pressed})=>[styles.action,styles.primary,pressed && styles.down]} onPress={primary}
              accessibilityLabel={label}>
              <Text adjustsFontSizeToFit numberOfLines={1} style={[styles.actionText,{flexShrink:1}]}>{label}</Text>
              <Icon name="next" size={18} weight={2.2} tint="#211607"/>
            </Pressable>
          </>}
        </View>
      </View>
      {mounted && reel.id !== null && stage.height>0 && total>0 && <Animated.View
        style={[StyleSheet.absoluteFill,{opacity:showScreen?screenLight:0,zIndex:dock?14:6}]}
        importantForAccessibility={showScreen&&!quiet&&!leaving?'auto':'no-hide-descendants'} accessibilityElementsHidden={!showScreen||quiet||leaving}
        pointerEvents={showScreen&&!quiet&&!leaving?'box-none':'none'}>
        <Mirador onReach={setReach} rememberPane={rememberPane} atmosphere={!reader&&quality.ambient} exhibit={showExhibit} leaving={leaving} key={reel.id + '-' + reel.general + '-' + (profile.place?.code??'')+'-'+quality.direct} stage={stage} total={total}
        place={profile.place?.code} dock={dock} undock={()=>setGrid(false)}
        id={reel.id} general={reel.general} ready={settled === reel.id || wide} full={wide} expand={setWide}
        active={foreground && showScreen && !quiet} onWatch={setWatching} reduced={still} sound={sound} quiet={toggleSound} interrupt={interrupt}
        reserveAudio={reserveScreenAudio} muted={screenMuted} setMuted={setScreenMuted} speaking={speaking}
        quick={performed || !quality.ambient || reader} performed={performedOnce} />
      </Animated.View>}
      {/* Keep the entire stage responsive while the paused glass recedes, including its old controls. */}
      {quiet&&stage.height>0&&<View accessible={false} pointerEvents="box-only"
        style={{position:'absolute',zIndex:10,top:stage.y,left:0,width:stage.width,height:stage.height}}
        {...knock} onTouchEnd={knock?e=>knock.onTouchEnd(e,stage.width):undefined}/>}
      {mayCast&&glass&&<ObsidianGlass key={glass.closing?'sink':'surface'} closing={glass.closing} box={glass.box} finish={doneGlass} quick={!glass.closing}/>}
      {panel==='presencia'&&canEnter&&<Presencia encounter={()=>present('roxi')} key={profile.account} active={foreground&&!screen&&!calling&&!cinema}
        sound={sound} mute={setSound} lite={!quality.ambient} selected={selected}
        profile={profile} exit={leave} choose={id=>{
          remember.interact();restore(id);
        }} enter={visit}/>}
      {panel==='vitrina'&&<Showroom key={profile.account+'-'+(selected??marketId)} id={selected??marketId}
        town={profile.place?.label} active={foreground&&!screen&&!calling} sound={sound}
        toggleSound={toggleSound} fromHand={false} motion={!still&&quality.ambient}
        enter={(item,query)=>visit(selected??marketId,item,query)}
        exit={()=>{leave();setGrid(true);}} redirect={id=>{remember.interact();restore(id);}}/>}
      {panel==='exhibit'&&feature&&feature.account===profile.account&&<Exhibition key={profile.account} account={profile.account}
        request={feature.request} active={foreground&&!screen&&!calling} sound={sound} toggleSound={toggleSound}
        motion={!reader&&!still&&quality.ambient} exit={leave} visit={(item,query)=>visit(marketId,item,query)}/>}
      {panel==='atlas' && <Atlas exhibit={()=>showExhibit({kind:'granada'})} key={profile.account} profile={profile} motion={foreground&&quality.ambient} exit={leave}/>}
      {panel==='options'&&<Options weather={weather} quality={quality} reduced={reduced} exit={leave}/>}
      {cinema && selected !== null && <View style={[StyleSheet.absoluteFill,styles.cinema]} accessibilityViewIsModal>
        <DistrictCinema key={selected} id={selected} autoStart={!still} browsing={screen !== null}
          sound={sound} toggleSound={toggleSound} browse={browse} close={cancel} />
        <View style={styles.actions}>
          <Pressable accessibilityRole="button" style={styles.action} onPress={() => open(selected)}
            accessibilityLabel={S.openNamed(S.districtNames[selected]!)}>
            <Text style={styles.actionText} numberOfLines={1} adjustsFontSizeToFit>{S.openNamed(S.districtNames[selected]!)}  ›</Text>
          </Pressable>
        </View>
      </View>}
      {grid && <View style={[StyleSheet.absoluteFill,{zIndex:12}]} accessibilityViewIsModal={!dock}>
        <View style={[styles.veil,{paddingTop:dock?148:8,paddingBottom:8}]}>
          <View style={styles.sheet}>
            <View style={styles.header}>
              <Text style={[styles.sheetTitle,{flexShrink:1}]} numberOfLines={1} adjustsFontSizeToFit accessibilityRole="header">{gallery?'Escenas':S.districts}</Text>
              <Pressable accessibilityRole="button" style={[styles.listButton,{paddingHorizontal:8,marginLeft:'auto'}]}
                onPress={()=>{setGrid(false);present('options');}}>
                <Text style={styles.navigation}>Ajustes</Text>
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel={S.backToDistricts} onPress={() => setGrid(false)}
                style={styles.cancel}><Text style={styles.chosen}>{S.close}</Text></Pressable>
            </View>
            {gallery?<><Text style={styles.hello}>Elegí un momento. Tocá la escena para volver.</Text>
              <ScrollView contentContainerStyle={{paddingHorizontal:14,paddingBottom:12}}>
                {scenes.map(([cue,title],i)=><Pressable key={cue} accessibilityRole="button"
                  onPress={()=>{interrupt();remember.interact();setNotice(null);setWide(false);setWatching('off');
                    setGrid(false);chooseScene(cue);requestEncounter(n=>n+1);}}
                  style={({pressed})=>[{flexDirection:'row',alignItems:'center',paddingHorizontal:8,minHeight:54,
                    borderBottomColor:'#413528',borderBottomWidth:StyleSheet.hairlineWidth},pressed&&styles.down]}>
                  <Text style={{color:'#B29562',width:40,fontSize:13}}>{String(i+1).padStart(2,'0')}</Text>
                  <Text style={{flex:1,color:'#FAE5BF',fontSize:17,fontFamily:'serif'}}>{title}</Text>
                  <Text style={styles.navigation}>▷</Text>
                </Pressable>)}
              </ScrollView>
              <Pressable style={styles.replay} accessibilityRole="button" onPress={()=>showScenes(false)}>
                <Text style={styles.navigation}>‹  {S.districts}</Text>
              </Pressable></>:<>
            <Text style={styles.hello} numberOfLines={1}>
              {S.localGreeting[profile.time]}{profile.first?', '+profile.first:''}{profile.place?'   ·   '+profile.place.label:''}
            </Text>
            <View style={styles.explore}>
              {canEnter&&<Pressable style={styles.presence} onPress={()=>{setGrid(false);present('presencia');}}
                accessibilityRole="button" accessibilityLabel="Alma, tocar la luz con Roxi">
                <Text style={styles.navigation} numberOfLines={1} adjustsFontSizeToFit>Alma  ›</Text>
              </Pressable>}
              <Pressable style={styles.presence} accessibilityRole="button" accessibilityLabel="Vitrina, explorar distritos"
                onPress={()=>{setGrid(false);present('vitrina');}}>
                <Text style={styles.navigation} numberOfLines={1} adjustsFontSizeToFit>Vitrina  ›</Text>
              </Pressable>
            </View>
            <ScrollView contentContainerStyle={styles.grid} showsVerticalScrollIndicator={false}>
              <View style={{width:'100%',flexDirection:'row',marginBottom:6}}>
                {(['moto','granada','managua'] as const).map(kind=><Pressable key={kind} accessibilityRole="button"
                  style={({pressed})=>[{flex:1,minHeight:46,justifyContent:'center',alignItems:'center'},pressed&&styles.down]}
                  onPress={()=>showExhibit({kind})}>
                  <Text style={styles.navigation} numberOfLines={1} adjustsFontSizeToFit>
                    {kind==='moto'?'Moto 360°  ›':kind==='managua'?'Managua 360°  ›':'Granada 360°  ›'}
                  </Text>
                </Pressable>)}
              </View>
              {S.districtNames.map((name, id) => (
                <Pressable key={name} accessibilityRole="button" accessibilityState={{selected: selected === id}}
                  accessibilityLabel={name}
                  onPress={() => choose(id)} style={({pressed}) => [
                    styles.cell, selected === id && styles.selected, pressed && styles.down,
                  ]}>
                  <Miniature id={id} size={47} />
                  <Text style={styles.cellName}>{name}</Text>
                </Pressable>
              ))}
            </ScrollView>
            {remember.available && <View style={styles.preference}>
              <Text style={[styles.label, {flexShrink: 1}]}>{S.rememberDistrict}</Text>
              <Switch accessibilityLabel={S.rememberDistrict} value={remember.enabled}
                trackColor={{true:'#A58751', false:'#37383B'}} onValueChange={remember.toggle} />
            </View>}
            {!still && <View style={styles.entrances}>
              {!reader&&<Pressable accessibilityRole="button" style={styles.replay} onPress={()=>showScenes(true)}>
                <Text style={styles.navigation} numberOfLines={1} adjustsFontSizeToFit>Escenas  ›</Text>
              </Pressable>}
              {(['obsidiana', 'guardian'] as const).map(film => {
                const title = film === 'obsidiana' ? 'Obsidiana' : 'El Guardián';
                return <Pressable key={film} accessibilityRole="button" style={styles.replay}
                  accessibilityLabel={S.welcome + ', ' + title}
                  onPress={() => { setGrid(false); cancel(); replay(film); }}>
                  <Text style={styles.navigation} numberOfLines={1} adjustsFontSizeToFit>▷  {title}</Text>
                </Pressable>;
              })}
            </View>}
            </>}
          </View>
        </View>
      </View>}
    </View>
  );
}

const styles = StyleSheet.create({
  hello: {color:'#B6C0C7',fontSize:14,paddingHorizontal:16,paddingBottom:8},
  scene: { flex: 1, width: '100%', maxWidth: 640, alignSelf: 'center' },
  black: { backgroundColor:'#000' },
  // The body plate extends past the boots. Composite the entire control area above that overscan.
  space: { minHeight: 139, justifyContent:'center', flexShrink:0, zIndex:3, backgroundColor:'#000' },
  cinema: { backgroundColor:'#000', justifyContent:'center', zIndex:10 },
  preference: {minHeight:48, paddingHorizontal:14, flexDirection:'row', alignItems:'center', justifyContent:'space-between'},
  explore:{flexDirection:'row',marginHorizontal:12,marginBottom:6,gap:10},
  presence:{flex:1,minHeight:48,paddingHorizontal:6,borderRadius:20,backgroundColor:'#211B13',
    borderColor:'#745735',borderWidth:1,alignItems:'center',justifyContent:'center'},
  entrances: { flexDirection: 'row', paddingHorizontal: 8, gap: 6 },
  replay: { flex: 1, minHeight:48, alignItems:'center', justifyContent:'center' },
  actions: { alignItems:'center', flexDirection:'row', gap:12, height:66, justifyContent:'center', paddingHorizontal:16 },
  call: { height:52, minWidth:58, paddingHorizontal:12, gap:6, flexDirection:'row', backgroundColor:'#100F0C',
    borderRadius:28, borderColor:'#796546', borderWidth:1, justifyContent:'center', alignItems:'center' },
  mic: {flexShrink:1, minHeight:52, justifyContent:'center', paddingHorizontal:12},
  action: { borderRadius:28, flexShrink:1, paddingHorizontal:24, backgroundColor:'#EACB91',
    height:52, justifyContent:'center', alignItems:'center' },
  primary: {flexGrow:1,maxWidth:284,flexDirection:'row',gap:7,paddingHorizontal:12,
    backgroundImage:'linear-gradient(172deg, #FBE7BC 0%, #ECC986 48%, #DBB16B 100%)',
    boxShadow:'inset 0 1px 0 rgba(255,255,245,.88), inset 0 -1px 0 rgba(92,57,4,.58)'},
  actionText: { fontSize:16, fontWeight:'600', color:'#0A0908' },
  signal: { height:2, width:57, borderRadius:2, marginBottom:18 },
  feedback: { alignItems:'center', justifyContent:'center', paddingHorizontal:20 },
  status: { textAlign:'center', color:color.text, fontSize:16, lineHeight:22 },
  header: { zIndex: 2, height:50, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16 },
  title: { position:'absolute',left:108,right:108,top:0,height:50,alignItems:'center',justifyContent:'center',zIndex:3 },
  brand: { fontFamily:'serif',color:'#F2CF8D',fontSize:24,letterSpacing:4,textShadowColor:'#67411A',textShadowRadius:6 },
  // The measured stage begins below these rows. No film can displace the search field.
  ask: { marginHorizontal:14, marginTop:2, marginBottom:4, zIndex:3 },
  guestTitle: {height:32,alignItems:'center',justifyContent:'center'},
  sell: { zIndex:4, maxWidth:88, flexDirection:'row', alignItems:'center', gap:5, height:38, marginVertical:5, paddingLeft:9, paddingRight:12, borderRadius:19,
    backgroundColor:'#CFA861', backgroundImage:'linear-gradient(176deg, #F8E8BF 0%, #E2BF7C 26%, #C2954A 58%, #A97C36 80%, #D2AC67 100%)',
    boxShadow:'inset 0 1px 0 rgba(255,250,232,0.85), inset 0 -1px 0 rgba(84,54,12,0.65), 0 5px 10px rgba(0,0,0,0.6)' },
  sellText: { flexShrink:1, fontSize:15, fontWeight:'700', color:'#1A1206' },
  flag: { flexDirection:'row', alignItems:'center', gap:6, marginTop:8, minHeight:34 },
  sound: { width:48, height:48, justifyContent:'center', alignItems:'center' },
  speaker: { width:38,height:38,borderRadius:19,alignItems:'center',justifyContent:'center',borderWidth:1,
    backgroundColor:'#0D1016',borderColor:'#34363B' },
  audible: { backgroundColor:'#17140E',borderColor:'#6C5530' },
  label: { color: color.textSecondary, fontSize: 13 },
  divider: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingHorizontal: space[5] },
  listButton: { minHeight: 44, justifyContent: 'center', flexShrink: 1 },
  navigation: { color: '#F6D79E', fontSize: 14, letterSpacing: .55 },
  caption: { color: color.textSecondary, fontSize: 13 },
  shortcuts: {flexDirection:'row',paddingHorizontal:edgeInset,alignItems:'stretch'},
  shortcut: {minHeight:buttonHeight,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:5},
  shortcutText: {color:'#F6D79E',fontSize:14,letterSpacing:.25,flexShrink:1,textAlign:'center'},
  separator: {position:'absolute',left:0,width:StyleSheet.hairlineWidth,height:14,backgroundColor:color.metalSoft},
  enabled: {color:'#98E9EB'},
  off: {borderColor:'#AFA595',borderTopColor:'transparent'},
  offStem: {backgroundColor:'#AFA595'},
  power: {width:12,height:12,borderWidth:1.4,borderRadius:6,borderColor:'#98E9EB',borderTopColor:'transparent',alignItems:'center'},
  stem: {width:1.5,height:6,borderRadius:1,backgroundColor:'#EACB91',marginTop:-3},
  play: {width:0,height:0,borderLeftWidth:8,borderLeftColor:'#EACB91',borderTopWidth:5,borderBottomWidth:5,borderColor:'transparent'},
  down: { opacity: .65, transform: [{scale: .96}] },
  chosen: { color: '#FFE2A5' },
  veil: { flex: 1, backgroundColor: 'rgba(0,0,0,.88)', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  sheet: { width: '100%', maxWidth: 530, maxHeight: '100%', backgroundColor: '#0A0C11', borderRadius: 24, paddingVertical: 14,
    borderWidth: 1, borderColor: color.metalSoft },
  sheetTitle: { color: '#F1D19A', fontFamily: 'serif', fontSize: 26 },
  cancel: { width: 46, height: 46, alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', padding: 8 },
  cell: { width: '33.33%', padding: 6, alignItems: 'center', borderRadius: radius.panel, borderWidth: 1, borderColor: 'transparent', gap: 5 },
  selected: { backgroundColor: '#211D16', borderColor: color.metalSoft },
  cellName: { color: color.text, fontSize: 13, textAlign: 'center' },
});
