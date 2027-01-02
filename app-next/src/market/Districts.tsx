import { useCallback, useEffect, useLayoutEffect, useReducer, useRef, useState, type ReactNode } from 'react';
import {
  Animated, useWindowDimensions, BackHandler, Easing, Linking, Pressable, ScrollView, StyleSheet, Switch, Text, View,
} from 'react-native';
import Reanimated, { useAnimatedStyle } from 'react-native-reanimated';
import { HomeHeader, DirectHome, HomeMenu, Heading } from './HomeTools';
import { districtScreen, homeFormat, quickScreen } from './home';
import { Sculpture } from './Sculpture';
import { fromPalm } from './Passage';
import { useReel } from './useReel';
import type { useBookmarks } from './SavedPins';
import type { ShopItem } from '../shop/paging';
import { Showroom } from './Showroom';
import { Presencia, presenceAvailable } from './Presencia';
import { Options, type useQuality } from './Options';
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
import { driver, type Screen } from '../roxi/driver';
import { ResumePlan } from '../ask/PlanMemory';
import { AskLine } from '../ask/AskLine';
import { Icon } from '../hub/icons';
import { Report } from '../hub/Report';
import { SAFETY } from '../words/safety';
import { districtPath } from './pages';
import { homeLayout, scene, type Arrival, type Entrance } from './continuity';
import { DistrictRail } from './DistrictRail';
import { DistrictCinema } from './Mercadito';
import { focusDistrict, marketId, showcases, type Focus } from './showcase';
import { Guardian } from './Guardian';
import { Obsidiana } from './Obsidiana';
import { RoxiPhotoButton } from '../roxi/PhotoButton';
import { ROXI_WHATSAPP } from '../roxi/whatsapp';
import { useIdle, type Scene } from './useIdle';
import { useReturn } from './useReturn';
import { MarketNews } from './MarketNews';
import { Mirador, MiradorPreview, SavedHome } from './Mirador';
import { useScreenChoice } from './useScreenChoice';
import type { StageBox } from './glass';
import { Presenter } from './Presenter';
import type { WallCue } from './studioActions';
import { tick } from '../hub/feel';
import { HomeStudio } from './HomeStudio';
import { useFilmBack } from './useFilmBack';
import { screenBottom } from './studioLayout';

type Props = {
  quality: ReturnType<typeof useQuality>;
  pins: ReturnType<typeof useBookmarks>;
  sound: boolean;
  setSound: (enabled: boolean) => void;
  arrival: Arrival;
  warmStudio: boolean;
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
    backgroundColor: state.value === 3 ? '#F4D18D' : '#C69A63',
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

const ignore=()=>{};
const scenes:[Scene,string][]=[
  ['check','Tocá dos veces'],['hombro','En mi hombro'],['temporal','Corazón en la lluvia'],['fuga','La moto se escapa'],
  ['foto','La foto'],['noche','Medianoche'],['luz','A oscuras'],['hurto','El Guardián travieso'],['vaho','Cristal empañado'],['bota','Las botas'],
  ['bond','El vínculo'],['butterfly','Mariposa'],['seat','Un descanso'],['heart','Corazón de luz'],
  ['rain','Bajo la lluvia'],['orbit','Órbita'],['world','En su mano'],['quill','La pluma'],
  ['eclipse','Eclipse'],['stars','Estrellas'],['thanks','Latido'],['clock','La hora'],
];
export function Districts({ quality, pins, reader, sound, setSound, arrival, warmStudio, reduced, foreground, google, greet, finish, interrupt, restart, replay, browse, speaking }: Props) {
  const [panel,setPanel]=useState<'atlas'|'options'|'presencia'|'vitrina'|'exhibit'|null>(null);
  const [feature,offer]=useState<{account:string;request:Exhibit}|null>(null);
  const profile=usePlace();
  // Drop the in-memory navigation trail (including editable questions) when a
  // member leaves. Guest -> member is allowed so sign-in can resume a draft.
  const previousAccount=useRef(profile.account);
  useLayoutEffect(()=>{
    if (previousAccount.current.startsWith('member.') && previousAccount.current!==profile.account) driver.close();
    previousAccount.current=profile.account;
  },[profile.account]);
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
  // Let the picker finish the gesture before unmounting its Pressable.
  // Otherwise Android can keep the responder until the next studio tap.
  const heldDistrict=useRef<number|null>(null);
  useEffect(()=>{if(!grid||!foreground)heldDistrict.current=null;},[grid,foreground]);
  const [gallery,showScenes]=useState(false);
  // Mirador remembers mute across districts. The studio speaker is per preview.
  const [screenMuted, setScreenMuted] = useState(false);
  const [wallSpeaker,setWallSpeaker]=useState<number|null>(null);
  const muteWall=useCallback(()=>setWallSpeaker(null),[]);
  const [menu,setMenu]=useState(false);
  const [saved,setSaved]=useState(false);
  const [wide,setWide]=useState(false);
  const dismissMirador=useCallback(()=>setWide(false),[]);
  const {exit:miradorExit,back:backToStudio}=useFilmBack(dismissMirador);
  const [total,setTotal]=useState(0);
  const [offscreen,setOffscreen]=useState(false);
  const {width:windowWidth,height:windowHeight,fontScale}=useWindowDimensions();
  const [all,setAll]=useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const {calling, hand} = scene(voice.phase, selected);
  const {replaying, live: homeReady} = homeLayout(arrival);
  const opening = !homeReady;
  const obsidiana = arrival === 'obsidiana';
  const [awake, setAwake] = useState(false);
  const railEnabled = !replaying || obsidiana;
  const railLit = !replaying || (obsidiana && awake);
  const mode=stageMode(panel,foreground,!!screen||grid||cinema||menu||saved||wide);
  const available=mode.home;
  const format=homeFormat(windowWidth,total||windowHeight,fontScale,quality.direct);
  const list=format.list && !replaying && !calling && !notice;
  const still=!quality.loaded || quality.still || reader || (list && !replaying);
  const weather=useWeather(profile.account,profile.place?.code,foreground&&!still&&quality.ambient&&!screen&&!calling&&(replaying||panel==='options'));
  const canEnter=presenceAvailable&&!still;
  useEffect(()=>{if(!canEnter&&panel==='presencia')leave();},[canEnter,panel,leave]);
  const live = available && !opening && quality.ambient && !calling;
  const [stage,setStage] = useState<StageBox>({width:0,height:0,y:0});
  useEffect(()=>{if(!grid||still||reader)showScenes(false);},[grid,still,reader]);
  const [sceneChoice,chooseScene]=useState<Scene>('bond');
  const [encounter,requestEncounter]=useState(0);
  const screenChoice = useScreenChoice();
  const preview = quality.loaded && !list && screenChoice.off === false && !calling && !notice && !replaying;
  const id=selected??marketId;
  const watching=foreground && !opening && !calling && !screen && wide;
  const reading=preview && available && !opening && !expanded;
  const reel=useReel(id,all,profile.account,watching || reading,profile.place?.code,wide);
  const eligible=mayIdle({home:available,opening,expanded,calling,speaking,notice:!!notice,watching:wide,still,reader});
  // The studio owns the stage. Only an explicitly requested scene may
  // replace it. Never start a timed idle or mount a presenter behind the room.
  const {idle,reset,touches,done,knock,holding}=useIdle(eligible,encounter,sceneChoice,true);
  const quiet=idle!==null;
  useEffect(()=>{if(!obsidiana)setAwake(false);},[obsidiana]);
  const closeSheets=()=>{setGrid(false);setMenu(false);setSaved(false);setWide(false);};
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
    interrupt();reset();remember.interact();setNotice(null);closeSheets();
    if(target==='roxi'){
      setPanel(null);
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
      setWide(true);
    }else present(target);
  },[last,calling,available,opening,selected,voice.end]);
  // A final Android Back can leave the Activity cached. Replay only on
  // returning from that explicit exit, never on a lock, call or app switch.
  const exiting=useRef(false);
  const cachedExit=useRef(false);
  useLayoutEffect(() => {
    if (!foreground && exiting.current) {
      exiting.current = false;
      cachedExit.current = true;
    } else if (foreground && cachedExit.current && quality.loaded) {
      cachedExit.current = false;
      // A short window or large text changes the layout, not the launch preference.
      if (!opening && !calling && !expanded) restart();
    }
  }, [foreground, quality.loaded, opening, calling, expanded, restart]);
  const back = useCallback(() => {
    if (arrival === 'pending') return true;
    if (arrival === 'opening') { interrupt(); return true; }
    if (screen || cinema || panel==='presencia' || panel==='vitrina') return false;
    if (panel) {leave();return true;}
    if (saved) {setSaved(false);return true;}
    if (menu) {setMenu(false);return true;}
    if (grid) {if(gallery)showScenes(false);else setGrid(false);return true;}
    reset();
    remember.interact();
    if (quiet) return true;
    if (wide) backToStudio();
    else if (calling) voice.end();
    else if (opening) interrupt();
    else if (expanded) cancel();
    else if (notice) setNotice(null);
    else {exiting.current=true;return false;}
    return true;
  }, [arrival, panel, quiet, leave, screen, cinema, grid, gallery, calling, voice.end, opening, interrupt, expanded, cancel, selected, reset, remember.interact, wide, backToStudio, saved, menu, notice]);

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

  const choose = (id: number, source: number | null = null) => {
    reset();
    remember.interact();
    setAll(false);
    if (selected !== id) {
      setOrigin(source);
      setPick(n => n + 1);
    }
    interrupt();
    setNotice(null);
    setGrid(false);
    setWide(false);
    dispatch({type:'resume',id});
  };
  const call = () => {
    closeSheets();interrupt();
    cancel();
    setNotice(null);
    if (calling) voice.end();
    else if (voice.phase === 'unsupported' || google) setNotice(google ? S.signIn : S.unavailable);
    else void voice.start();
  };
  // The district's full page: a screen of this app when there is one, else its page on the website.
  const open = (id: number, at?:{x:number;y:number}) => {
    if(screen || calling || !foreground) return;
    const target=districtScreen(id);
    const path=districtPath(showcases[id]!.key);
    if (!path) return;
    closeSheets();interrupt();reset();remember.opened(id);setNotice(null);
    if (!cinema && selected!==id) {setOrigin(null);dispatch({type:'resume',id});}
    if (target) {
      if(at && !still && quality.ambient && Number.isFinite(at.x) && Number.isFinite(at.y)) fromPalm(target,at);
      driver.show(target);
    } else void WebBrowser.openBrowserAsync(SERVER_URL+path);
  };
  // Leave the vitrina mounted under the shop modal so Back restores the exact search and pair.
  const visit = (id:number,item?:ShopItem,query='') => {
    if (screen || calling || !foreground) return;
    if (!item && (id!==marketId || !query.trim())) { open(id);return; }
    interrupt();reset();remember.opened(id);restore(id);
    if (!item) { driver.show({kind:'shop',query:query.trim()});return; }
    if (!driver.go(item.path)) void WebBrowser.openBrowserAsync(SERVER_URL+item.path);
  };
  const ask=()=>{interrupt();driver.show({kind:'tool',district:'mercado',tool:'ask'});};
  const districts=()=>{interrupt();closeSheets();cancel();setGrid(true);};
  const mirador=()=>{interrupt();closeSheets();cancel();setWide(true);};
  const savedItems=()=>{interrupt();setMenu(false);setSaved(true);};
  const [glassTime,setGlassTime]=useState<WallCue|undefined>();
  const watch=(at?:WallCue)=>{
    if (at && quality.tactile && !still) tick();
    setGlassTime(at);
    interrupt();closeSheets();setNotice(null);
    dispatch({type:'cinema',id});
  };
  const cine=()=>watch();
  const studioGo=(target:Screen)=>{
    if (!foreground || calling || driver.get().screen) return;
    interrupt();reset();remember.opened(id);
    driver.show(target.kind==='tool'?{...target,fromStudio:true}:target);
  };
  const routes={atlas:()=>present('atlas'),fiado:()=>{closeSheets();interrupt();driver.show({kind:'fiado'});},call,districts,mirador};
  const question=<View style={styles.ask}>
    <AskLine direct={list} call={call} short={format.compact||reader} onPress={ask}/>
    {homeReady && <ResumePlan key={profile.account} interrupt={interrupt}/>}
  </View>;
  const favorite=remember.favorite;
  const performing=replaying||quiet;
  useEffect(()=>{if(performing||list)setOffscreen(false);},[performing,list]);
  const visible=available&&!calling&&!notice&&!expanded&&!offscreen;
  const studio=<HomeStudio id={id} active={visible&&!opening} warm={visible&&warmStudio}
    sound={sound} speaking={speaking} listen={wallSpeaker===id} mute={muteWall}
    enableSound={()=>{interrupt();setSound(true);setWallSpeaker(id);}}
    still={still} busy={calling||!!notice} open={open} cine={watch} go={studioGo} ambient={quality.ambient} origin={origin??.5}/>;
  const rail=<DistrictRail selected={selected} tactile={quality.tactile} live={(live && !quiet && !still) || (obsidiana && awake && available && quality.ambient)}
    choose={choose} open={open} activity={reset} onSwipeStart={muteWall}
    follow={available&&!opening&&!calling&&!performing&&!reader}/>;

  return (
    <View style={styles.scene} {...touches} onLayout={e => setTotal(e.nativeEvent.layout.height)}
      onTouchStart={() => { exiting.current=false; remember.interact(); touches.onTouchStart(); }}>
      <View style={[styles.scene,!!panel && {opacity:0}]} pointerEvents={mode.hidden ? 'none':'auto'}
        accessibilityElementsHidden={mode.hidden} importantForAccessibility={mode.hidden?'no-hide-descendants':'auto'}>
        <HomeHeader greeting={S.localGreeting[profile.time]+(profile.first?', '+profile.first:'')}
          menu={()=>{interrupt();cancel();setMenu(true);}} muted={!sound} unmute={toggleSound}
          sell={()=>{interrupt();driver.show({kind:'sell',fields:{}});}}/>
        {list ? <DirectHome {...routes} studio={studio} ask={question} google={google} open={key=>{
          const next=quickScreen(key);
          if(!next)return;
          const chosen=showcases.findIndex(it=>it.key===key);
          interrupt();remember.opened(chosen);dispatch({type:'resume',id:chosen});driver.show(next);
        }}/> : <>
        {performing ? <>
        <Presenter reach={null} sharing={false} storm={!!weather.sample?.storm} rain={weather.rain}
          key={still?'still':'animated'} ambient={!still&&quality.ambient} alongside={false} onStage={setStage} settled={ignore}
          direct={direct} holding={holding} idle={idle} district={selected} idleSound={sound&&!speaking} done={done}
          origin={origin} pick={pick} active={available&&!opening}
          selected={opening || quiet ? null : hand} sound={sound && !speaking && !calling} reduced={still}
          talking={calling} response={voice.lines.at(-1)?.id ?? 0} expanded={expanded}
          onExpanded={enlarged}
          call={call} onObject={at=>{if(expanded)cancel();else if(selected!==null)open(selected,at);}}
          intro={obsidiana ? <Obsidiana active={arrival === 'obsidiana' && available && !calling} sound={sound}
            awaken={() => setAwake(true)} finish={finish} skip={interrupt} /> : undefined}
          portrait={arrival === 'guardian' ? <Guardian active={available} sound={sound} greet={greet} finish={finish} />
            : arrival === 'pending' ? <View style={[StyleSheet.absoluteFill, styles.black]} /> : undefined}
        />
        <Animated.View pointerEvents={railEnabled ? 'auto' : 'none'} accessibilityElementsHidden={!railEnabled}
          importantForAccessibility={railEnabled ? 'auto' : 'no-hide-descendants'}
          style={[styles.space,{opacity: controls}]}>
          <Pressable accessibilityRole="button" onPress={replaying?interrupt:reset} style={styles.skip}>
            <Text style={styles.navigation}>{S.skip}</Text>
          </Pressable>
          {rail}
        </Animated.View>
        </> : <ScrollView style={styles.home} contentContainerStyle={styles.page} bounces={false}
          showsVerticalScrollIndicator={false} overScrollMode="never" scrollEventThrottle={100}
          onScroll={e=>setOffscreen(e.nativeEvent.contentOffset.y>e.nativeEvent.layoutMeasurement.width*screenBottom)}>
          {studio}
          {calling || notice ? <View style={styles.conversation}>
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
          </View> : null}
        {calling && <View style={styles.actions}>
            <RoxiPhotoButton style={styles.mic} textStyle={styles.navigation} />
            {voice.phase === 'live' && (
              <Pressable style={styles.mic} accessibilityRole="button" onPress={() => voice.setMuted(!voice.muted)}>
                <Text style={styles.navigation} numberOfLines={1} adjustsFontSizeToFit>{voice.muted ? S.unmute : S.mute}</Text>
              </Pressable>
            )}
            <Pressable accessibilityRole="button" style={styles.action} onPress={call}>
              <Text style={styles.actionText}>{S.endCall}</Text>
            </Pressable>
        </View>}
          </View> : <>
            <View style={styles.strip}>
              <Heading open={districts}/>
              {rail}
            </View>
            <View style={styles.tools}>
              {question}
              {preview && <MiradorPreview reel={reel} id={id} open={mirador} interrupt={interrupt}/>}
              {reading && (all || id===marketId) && profile.account.startsWith('member.') &&
                <MarketNews key={profile.account} interrupt={interrupt}/>}
              <Invitation key={profile.account} account={profile.account} offer={showExhibit}
                visible={available&&!opening&&!expanded&&total>=745}/>
              {google && <View style={styles.account}>{google}</View>}
            </View>
          </>}
        </ScrollView>}
        </>}
      </View>
      {quiet && stage.height>0 && <View accessible={false} pointerEvents="box-only"
        style={{position:'absolute',zIndex:8,top:stage.y,left:0,width:stage.width,height:stage.height}}
        {...knock} onTouchEnd={knock?e=>knock.onTouchEnd(e,stage.width):undefined}/>}
      {wide && <Mirador reel={reel} id={id} pins={pins} active={foreground&&!screen&&!calling&&!saved&&!opening}
        reduced={still} sound={sound} muted={screenMuted} setMuted={setScreenMuted} toggleSound={toggleSound}
        interrupt={interrupt} speaking={speaking} exit={backToStudio} fadeExit={miradorExit} ask={ask} saved={savedItems}
        districts={districts} cine={cine} exhibit={showExhibit}/>}
      {menu && <HomeMenu {...routes} close={()=>setMenu(false)} settings={()=>present('options')} google={google}
        cine={cine} cineName={showcases[id]!.title} saved={savedItems} sound={sound} toggleSound={toggleSound}
        direct={quality.direct} toggleDirect={()=>{quality.change(quality.direct?'auto':'direct');setMenu(false);}}
        preview={screenChoice.off===false} togglePreview={screenChoice.off?screenChoice.turnOn:screenChoice.turnOff}
        favorite={favorite===null?undefined:{title:showcases[favorite]!.title,open:()=>open(favorite)}}/>}
      {saved&&<SavedHome pins={pins} exit={()=>setSaved(false)}/>}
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
          sound={sound} toggleSound={toggleSound} browse={browse} close={cancel}
          studio={{at:glassTime, tactile:quality.tactile, motion:quality.ambient&&!still, go:studioGo}} />
        <View style={styles.actions}>
          <Pressable accessibilityRole="button" style={styles.action} onPress={() => open(selected)}
            accessibilityLabel={S.openNamed(S.districtNames[selected]!)}>
            <Text style={styles.actionText} numberOfLines={1} adjustsFontSizeToFit>{S.openNamed(S.districtNames[selected]!)}  ›</Text>
          </Pressable>
        </View>
      </View>}
      {grid && <View style={[StyleSheet.absoluteFill,{zIndex:12}]} accessibilityViewIsModal>
        <View style={[styles.veil,{paddingTop:8,paddingBottom:8}]}>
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
                  onPress={()=>{interrupt();remember.interact();setNotice(null);setWide(false);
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
            <ScrollView showsVerticalScrollIndicator={false}>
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
            <View style={styles.grid}>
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
                  accessibilityHint={list?'Abrir distrito':S.quickDistrict}
                  onPress={()=>open(id)}
                  onLongPress={list?undefined:()=>{
                    if(reader)choose(id);
                    else heldDistrict.current=id;
                  }}
                  onPressOut={()=>{
                    if(heldDistrict.current!==id)return;
                    heldDistrict.current=null;
                    choose(id);
                  }}
                  style={({pressed}) => [
                    styles.cell, format.columns===2&&{width:'50%'}, selected === id && styles.selected, pressed && styles.down,
                  ]}>
                  <Sculpture id={id} size={61} />
                  <Text style={styles.cellName}>{name}</Text>
                </Pressable>
              ))}
            </View>
            {!list&&<Text style={styles.tip}>{S.studioTip}</Text>}
            {remember.canPin && <View style={styles.preference}>
              <Text style={[styles.label,{flex:1}]}>Fijar {showcases[id]!.title} en el menú</Text>
              <Switch accessibilityLabel={'Fijar '+showcases[id]!.title+' en el menú'} value={favorite===id}
                trackColor={{true:'#A58751', false:'#37383B'}} onValueChange={v=>remember.pinDistrict(v?id:null)}/>
            </View>}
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
            </ScrollView>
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
  space:{flexShrink:0,zIndex:3,backgroundColor:'#000',paddingBottom:4},
  home:{flex:1,backgroundColor:'#000'},
  page:{flexGrow:1,backgroundColor:'#000',paddingBottom:12},
  strip:{backgroundColor:'#000',paddingBottom:8,flexGrow:1,justifyContent:'center'},
  tools:{paddingBottom:4,gap:3},
  skip:{minHeight:48,alignItems:'center',justifyContent:'center'},
  conversation:{flexGrow:1,minHeight:204,justifyContent:'center',paddingTop:18},
  account:{minHeight:58,marginTop:6,alignItems:'center',justifyContent:'center'},
  tip:{fontSize:14,lineHeight:20,color:'#C7C2BA',paddingHorizontal:16,paddingVertical:10},
  cinema: { backgroundColor:'#000', justifyContent:'center', zIndex:10 },
  preference: {minHeight:48, paddingHorizontal:14, flexDirection:'row', alignItems:'center', justifyContent:'space-between'},
  explore:{flexDirection:'row',marginHorizontal:12,marginBottom:6,gap:10},
  presence:{flex:1,minHeight:48,paddingHorizontal:6,borderRadius:20,backgroundColor:'#211B13',
    borderColor:'#745735',borderWidth:1,alignItems:'center',justifyContent:'center'},
  entrances: { flexDirection: 'row', paddingHorizontal: 8, gap: 6 },
  replay: { flex: 1, minHeight:48, alignItems:'center', justifyContent:'center' },
  actions: { alignItems:'center', flexDirection:'row', gap:12, height:66, justifyContent:'center', paddingHorizontal:16 },
  mic: {flexShrink:1, minHeight:52, justifyContent:'center', paddingHorizontal:12},
  action: { borderRadius:28, flexShrink:1, paddingHorizontal:24, backgroundColor:'#EACB91',
    height:52, justifyContent:'center', alignItems:'center' },
  actionText: { fontSize:16, fontWeight:'600', color:'#0A0908' },
  signal: { height:2, width:57, borderRadius:2, marginBottom:18 },
  feedback: { alignItems:'center', justifyContent:'center', paddingHorizontal:20 },
  status: { textAlign:'center', color:color.text, fontSize:16, lineHeight:22 },
  header: { zIndex: 2, height:50, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16 },
  ask: {marginHorizontal:14,marginTop:4},
  flag: { flexDirection:'row', alignItems:'center', gap:6, marginTop:8, minHeight:34 },
  label: { color: color.textSecondary, fontSize: 13 },
  divider: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingHorizontal: space[5] },
  listButton: { minHeight: 44, justifyContent: 'center', flexShrink: 1 },
  navigation: { color: '#F6D79E', fontSize: 14, letterSpacing: .55 },
  down: { opacity: .65, transform: [{scale: .96}] },
  chosen: { color: '#FFE2A5' },
  veil: { flex: 1, backgroundColor: 'rgba(0,0,0,.88)', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  sheet: { width: '100%', maxWidth: 530, maxHeight: '100%', backgroundColor: '#080809', borderRadius: 24, paddingVertical: 14,
    borderWidth: 1, borderColor: color.metalSoft },
  sheetTitle: { color: '#F1D19A', fontFamily: 'serif', fontSize: 26 },
  cancel: { width: 54, height: 48, alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', padding: 8 },
  cell: { width: '33.33%', padding: 6, alignItems: 'center', borderRadius: radius.panel, borderWidth: 1, borderColor: 'transparent', gap: 5 },
  selected: { backgroundColor: '#211D16', borderColor: color.metalSoft },
  cellName: { color: color.text, fontSize: 14, textAlign: 'center' },
});
