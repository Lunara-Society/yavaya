import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import * as SecureStore from 'expo-secure-store';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, AppState, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../mobile/src/business/auth';
import { useRoxi } from '../../mobile/src/roxi/voice-context';
import { GoogleButton } from './GoogleButton';
import { entrance, OBSIDIANA_SEEN, type Arrival } from './market/continuity';
import { Districts } from './market/Districts';
import { driver } from './roxi/driver';
import { GREETED_ON_KEY, localDay, shouldGreet } from './roxi/greeting';
import { Shop } from './shop/Shop';

const GREETING = require('../assets/roxi/roxi-greeting.mp3');

/** One stage for the entire session. The microphone has no authority over video mounting. */
export function Stage() {
  const insets = useSafeAreaInsets();
  const auth = useAuth();
  const voice = useRoxi();
  const [sound, setSound] = useState(true);
  const [arrival, setArrival] = useState<Arrival>('pending');
  const [reduced, setReduced] = useState<boolean | null>(null);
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
      if (flag) setArrival('open');
    });
    const load = async () => {
      const [seen, day, reduce, reader, quality] = await Promise.all([
        SecureStore.getItemAsync(OBSIDIANA_SEEN).catch(() => '1'),
        SecureStore.getItemAsync(GREETED_ON_KEY).catch(() => null),
        AccessibilityInfo.isReduceMotionEnabled().catch(() => true),
        AccessibilityInfo.isScreenReaderEnabled().catch(() => true),
        SecureStore.getItemAsync('nexus.render.v1').catch(() => 'direct'),
      ]);
      if (disposed) return;
      greeted.current = day;
      const flag = changed ?? reduce;
      setReduced(flag);
      // A tap or accessibility change during startup takes precedence over a late read.
      setArrival(previous => previous === 'pending'
        ? entrance(seen !== null, flag, readerChanged ?? reader, quality) : previous);
    };
    void load();
    const safe = setTimeout(() => {
      disposed=true;
      setReduced(value => value ?? true);
      setArrival(previous => previous === 'pending' ? 'open' : previous);
    }, 1600);
    return () => { disposed = true; clearTimeout(safe); app.remove(); motion.remove(); accessibility.remove(); };
  }, []);

  const speak = useCallback(() => {
    const day = localDay(new Date());
    if (!sound || !maySpeak.current || !shouldGreet(greeted.current, day)) return;
    greeted.current = day;
    greeting.play();
    void SecureStore.setItemAsync(GREETED_ON_KEY, day).catch(() => undefined);
  }, [greeting, sound]);

  const finish = useCallback(() => {
    setArrival('open');
    if (arrival === 'obsidiana') {
      void SecureStore.setItemAsync(OBSIDIANA_SEEN, '1').catch(() => undefined);
    }
  }, [arrival]);

  const interrupt = useCallback(() => {
    maySpeak.current = false;
    greeting.pause();
    if (arrival !== 'open') finish();
  }, [arrival, finish, greeting]);

  useEffect(() => {
    if (!foreground || !sound) greeting.pause();
    if (!foreground) return;
    if (arrival !== 'quick' && arrival !== 'open') return;
    const timer = setTimeout(() => {
      if (arrival === 'quick') finish();
      if (voice.phase === 'idle') speak();
    }, arrival === 'quick' ? 960 : 350);
    return () => clearTimeout(timer);
  }, [arrival, foreground, sound, finish, speak, greeting, voice.phase]);

  return (
    <View style={{flex: 1, backgroundColor: '#000', paddingTop: insets.top, paddingBottom: insets.bottom}}>
      <Shop />
      <Districts sound={sound} setSound={setSound} arrival={arrival} reduced={reduced !== false} foreground={foreground}
        greet={speak} finish={finish} interrupt={interrupt} speaking={greetingStatus.playing}
        replay={film => { interrupt(); setArrival(film); }}
        google={auth.status === 'signed_out' ?
          <GoogleButton onPress={() => { interrupt(); void auth.signIn('google'); }} /> : null}
        browse={() => { interrupt(); driver.show({kind: 'shop', query: ''}); }} />
    </View>
  );
}
