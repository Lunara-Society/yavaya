import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import * as SecureStore from 'expo-secure-store';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AccessibilityInfo, AppState, StatusBar, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../mobile/src/business/auth';
import { useRoxi } from '../../mobile/src/roxi/voice-context';
import { GoogleButton } from './GoogleButton';
import { advanceArrival, blackInterval, entrance, type Arrival } from './market/continuity';
import { useLaunch } from './market/useLaunch';
import { RoxiOpening } from './market/RoxiOpening';
import { Districts } from './market/Districts';
import { HubHost } from './hub/HubHost';
import { Arrivals } from './links/Arrivals';
import { driver } from './roxi/driver';
import { useDriver } from './roxi/useDriver';
import { GREETED_ON_KEY, localDay, shouldGreet } from './roxi/greeting';
import { Shop } from './shop/Shop';

const GREETING = require('../assets/roxi/roxi-greeting.mp3');

/** One stage for the entire session. The microphone has no authority over video mounting. */
export function Stage() {
  const insets = useSafeAreaInsets();
  const auth = useAuth();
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

  // Only a foreground automatic opening starts a window. A cached Activity
  // may wait in the background for hours after a deliberate Android exit.
  const marked = useRef(false);
  const { screen } = useDriver();
  useEffect(() => {
    if (arrival !== 'opening') { marked.current = false; return; }
    if (!foreground || screen || marked.current) return;
    marked.current = true;
    mark();
  }, [arrival, foreground, screen, mark]);
  const restart = useCallback(() => {
    if (screen || readerEnabled || reduced !== false || recent()) return;
    setArrival(previous => previous === 'open' ? 'opening' : previous);
  }, [readerEnabled, reduced, recent, screen]);
  const finish = useCallback(() => setArrival('open'), []);
  // Somebody who came for something, from an alert, a link or a shared photo, is not made to watch the opening.
  useEffect(() => {
    if (!screen || arrival === 'open') return;
    maySpeak.current = false;
    finish();
  }, [screen, arrival, finish]);

  const cut = useCallback(() => {
    setArrival(previous => advanceArrival(previous, 'opening'));
  }, []);
  const reveal = useCallback(() => {
    setArrival(previous => advanceArrival(previous, 'blackout'));
  }, []);
  const covered = arrival === 'pending' || arrival === 'opening' || arrival === 'blackout';
  const interrupt = useCallback(() => {
    if (arrival === 'blackout') return;
    if (arrival === 'opening') { cut(); return; }
    maySpeak.current = false;
    greeting.pause();
    if (arrival !== 'open') finish();
  }, [arrival, finish, greeting, cut]);

  useEffect(() => {
    if (!foreground || !sound) greeting.pause();
    if (!foreground) return;
    if (arrival !== 'open') return;
    const timer = setTimeout(() => {
      if (voice.phase === 'idle') speak();
    }, 350);
    return () => clearTimeout(timer);
  }, [arrival, foreground, sound, finish, speak, greeting, voice.phase]);

  // Keep the stage warm but inert. The launch film owns the whole window, outside the safe insets.
  return (
    <View style={styles.root}>
      <View style={[styles.root, {paddingTop: insets.top, paddingBottom: insets.bottom}, covered && arrival !== 'blackout' && styles.hidden]}
        pointerEvents={covered ? 'none' : 'auto'} accessibilityElementsHidden={covered}
        importantForAccessibility={covered ? 'no-hide-descendants' : 'auto'}>
        <Shop />
        <HubHost />
        <Arrivals />
        <Districts reader={readerEnabled} sound={sound} setSound={setSound} arrival={arrival} reduced={reduced !== false} foreground={foreground && arrival !== 'blackout'}
          greet={speak} finish={finish} interrupt={interrupt} speaking={greetingStatus.playing}
          restart={restart} replay={film => { interrupt(); setArrival(film); }}
          google={auth.status === 'signed_out' ?
            <GoogleButton onPress={() => { interrupt(); void auth.signIn('google'); }} /> : null}
          browse={() => { interrupt(); driver.show({kind: 'shop', query: ''}); }} />
      </View>
      {covered && <StatusBar hidden animated={false} />}
      {covered && (arrival === 'blackout'
        ? <Blackout active={foreground} finish={reveal} />
        : <View style={[StyleSheet.absoluteFill, styles.cover]} testID="roxi-launch">
            {arrival === 'opening' && <RoxiOpening active={foreground} sound={sound} cut={cut} />}
          </View>)}
    </View>
  );
}

// Keep the cover opaque until the same commit that activates Obsidiana.
function Blackout({active, finish}: {active: boolean; finish: () => void}) {
  const [hold] = useState(() => blackInterval(ms => {
    const timer = setTimeout(finish, ms);
    return () => clearTimeout(timer);
  }));
  useLayoutEffect(() => {
    if (!active) return;
    const frame = requestAnimationFrame(hold.resume);
    return () => { cancelAnimationFrame(frame); hold.pause(); };
  }, [hold, active]);
  return <View testID="roxi-launch" style={[StyleSheet.absoluteFill, styles.cover]} />;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  hidden: { opacity: 0 },
  cover: { backgroundColor: '#000' },
});
