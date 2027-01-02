import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import * as SecureStore from 'expo-secure-store';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, AppState, StatusBar, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../mobile/src/business/auth';
import { useRoxi } from '../../mobile/src/roxi/voice-context';
import { GoogleButton } from './GoogleButton';
import { advanceArrival, homeLayout, entrance, type Arrival } from './market/continuity';
import { useLaunch } from './market/useLaunch';
import { RoxiOpening } from './market/RoxiOpening';
import { Districts } from './market/Districts';
import { HubHost } from './hub/HubHost';
import { SanctuarySettings } from './hub/Santuario';
import { Arrivals } from './links/Arrivals';
import { driver } from './roxi/driver';
import { useDriver } from './roxi/useDriver';
import { GREETED_ON_KEY, localDay, shouldGreet } from './roxi/greeting';
import { useBookmarks } from './market/SavedPins';
import { DistrictMotion } from './hub/feel';
import { useQuality } from './market/Options';
import { Shop } from './shop/Shop';

const GREETING = require('../assets/roxi/roxi-greeting.mp3');

/** One stage for the entire session. The microphone has no authority over video mounting. */
export function Stage() {
  const insets = useSafeAreaInsets();
  const auth = useAuth();
  const pins = useBookmarks();
  const voice = useRoxi();
  const {loadLaunch, recent, mark} = useLaunch(auth);
  const [sound, setSound] = useState(true);
  const [arrival, setArrival] = useState<Arrival>('pending');
  const [reduced, setReduced] = useState<boolean | null>(null);
  const [readerEnabled,setReaderEnabled]=useState(true);
  const [foreground, setForeground] = useState(AppState.currentState === 'active');
  const greeting = useAudioPlayer(GREETING);
  // While Roxi greets, the Mirador screen holds its sound so the two never talk over each other.
  const greetingStatus = useAudioPlayerStatus(greeting);
  const greeted = useRef<string | null>(null);
  const maySpeak = useRef(true);

  useEffect(() => {
    let disposed = false;
    let changed: boolean | undefined;
    let readerChanged: boolean | undefined;
    const app = AppState.addEventListener('change', state => setForeground(state === 'active'));
    const motion = AccessibilityInfo.addEventListener('reduceMotionChanged', flag => {
      changed = flag;
      setReduced(flag);
      if (flag) setArrival('open');
    });
    const accessibility = AccessibilityInfo.addEventListener('screenReaderChanged', flag => {
      readerChanged = flag;
      setReaderEnabled(flag);
      if (flag) setArrival('open');
    });
    const load = async () => {
      const [day, , reduce, reader, quality] = await Promise.all([
        SecureStore.getItemAsync(GREETED_ON_KEY).catch(() => null),
        loadLaunch(),
        AccessibilityInfo.isReduceMotionEnabled().catch(() => true),
        AccessibilityInfo.isScreenReaderEnabled().catch(() => true),
        SecureStore.getItemAsync('nexus.render.v1').catch(() => 'direct'),
      ]);
      if (disposed) return;
      greeted.current = day;
      const flag = changed ?? reduce;
      setReduced(flag);
      setReaderEnabled(readerChanged ?? reader);
      // A tap or accessibility change during startup takes precedence over a late read.
      setArrival(previous => previous === 'pending'
        ? entrance(flag, readerChanged ?? reader, quality, recent()) : previous);
    };
    void load();
    const safe = setTimeout(() => {
      disposed=true;
      setReduced(value => value ?? true);
      setArrival(previous => previous === 'pending' ? 'open' : previous);
    }, 1600);
    return () => { disposed = true; clearTimeout(safe); app.remove(); motion.remove(); accessibility.remove(); };
  }, [loadLaunch, recent]);

  const speak = useCallback(() => {
    const day = localDay(new Date());
    if (!sound || !maySpeak.current || !shouldGreet(greeted.current, day)) return;
    greeted.current = day;
    greeting.play();
    void SecureStore.setItemAsync(GREETED_ON_KEY, day).catch(() => undefined);
  }, [greeting, sound]);

  const { screen } = useDriver();
  const sanctuary = screen?.kind === 'hub' && screen.district === 'santuario';
  const view = screen?.kind === 'hub' ? screen.district : screen?.kind ?? 'home';
  const quality = useQuality(reduced !== false, foreground && arrival === 'open' && !readerEnabled && voice.phase === 'idle',view);
  const motion = foreground && quality.loaded && quality.ambient && !readerEnabled;
  const restart = useCallback(() => {
    if (screen) return;
    const next = entrance(reduced !== false, readerEnabled, quality.mode, recent());
    setArrival(previous => previous === 'open' ? next : previous);
  }, [readerEnabled, reduced, quality.mode, recent, screen]);
  const finish = useCallback(() => {
    if (arrival === 'guardian' || arrival === 'obsidiana') {
      setArrival(previous => advanceArrival(previous, arrival));
    }
  }, [arrival]);
  // Somebody who came for something, from an alert, a link or a shared photo, is not made to watch the opening.
  useEffect(() => {
    if (!screen || arrival === 'open') return;
    maySpeak.current = false;
    setArrival('open');
  }, [screen, arrival]);

  const cut = useCallback(() => {
    setArrival(previous => advanceArrival(previous, 'opening'));
  }, []);
  const {covered} = homeLayout(arrival);
  const [warm,setWarm]=useState(false);
  const shutter=useRef(new Animated.Value(1)).current;
  const reveal=useCallback(()=>{
    Animated.timing(shutter,{toValue:0,duration:170,useNativeDriver:true}).start();
  },[shutter]);
  useEffect(()=>{
    if (arrival==='opening') return;
    setWarm(false);
    shutter.setValue(1);
  },[arrival,shutter]);
  const interrupt = useCallback(() => {
    maySpeak.current = false;
    greeting.pause();
    if (arrival !== 'open') setArrival('open');
  }, [arrival, greeting]);

  useEffect(() => {
    if (!foreground || !sound) greeting.pause();
    if (sanctuary) { maySpeak.current = false; greeting.pause(); return; }
    if (!foreground) return;
    if (arrival !== 'open') return;
    const timer = setTimeout(() => {
      if (voice.phase === 'idle') speak();
    }, 350);
    return () => clearTimeout(timer);
  }, [arrival, foreground, sound, speak, greeting, voice.phase, sanctuary]);

  // Keep the stage warm but inert. The launch film owns the whole window, outside the safe insets.
  return (
    <View style={styles.root}>
      <View style={[styles.root, {paddingTop: insets.top, paddingBottom: insets.bottom}]}
        pointerEvents={covered ? 'none' : 'auto'} accessibilityElementsHidden={covered}
        importantForAccessibility={covered ? 'no-hide-descendants' : 'auto'}>
        <DistrictMotion.Provider value={motion}>
          <Shop pins={pins} foreground={foreground} />
          <SanctuarySettings.Provider value={{
            available: sanctuary && foreground && arrival === 'open' && !greetingStatus.playing &&
              voice.phase !== 'starting' && voice.phase !== 'live',
            autoplay: quality.loaded && !quality.still && !readerEnabled,
            sound, toggleSound: () => setSound(value => !value),
          }}>
            <HubHost foreground={foreground} turnModels={quality.loaded && !quality.still && !readerEnabled} />
          </SanctuarySettings.Provider>
        </DistrictMotion.Provider>
        <Arrivals />
        <Districts quality={quality} pins={pins} reader={readerEnabled} sound={sound} setSound={setSound} arrival={arrival} warmStudio={warm && arrival==='opening'} reduced={reduced !== false} foreground={foreground}
          greet={speak} finish={finish} interrupt={interrupt} speaking={greetingStatus.playing}
          restart={restart} replay={film => { interrupt(); setArrival(film); }}
          google={auth.status === 'signed_out' ?
            <GoogleButton onPress={() => { interrupt(); void auth.signIn('google'); }} /> : null}
          browse={() => { interrupt(); driver.show({kind: 'shop', query: ''}); }} />
      </View>
      {covered && <StatusBar hidden animated={false} />}
      {covered && <Animated.View style={[StyleSheet.absoluteFill, styles.cover,{opacity:shutter}]} testID="roxi-launch">
        {arrival === 'opening' && <RoxiOpening active={foreground && !screen} sound={sound} cut={cut} mark={mark}
          prepare={()=>setWarm(true)} reveal={reveal} />}
      </Animated.View>}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  cover: { backgroundColor: '#000' },
});
