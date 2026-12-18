import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import * as SecureStore from 'expo-secure-store';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, AppState, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../mobile/src/business/auth';
import { useRoxi } from '../../mobile/src/roxi/voice-context';
import { GoogleButton } from './GoogleButton';
import { entrance, type Arrival } from './market/continuity';
import { Districts } from './market/Districts';
import { driver } from './roxi/driver';
import { GREETED_ON_KEY, localDay, shouldGreet } from './roxi/greeting';
import { Shop } from './shop/Shop';

const GREETING = require('../assets/roxi/roxi-greeting.mp3');
const WELCOME = 'roxi.guardianSeen.v2';

/** One stage for the entire session. The microphone has no authority over video mounting. */
export function Stage() {
  const insets = useSafeAreaInsets();
  const auth = useAuth();
  const voice = useRoxi();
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
    const app = AppState.addEventListener('change', state => setForeground(state === 'active'));
    const motion = AccessibilityInfo.addEventListener('reduceMotionChanged', flag => {
      changed = flag;
      setReduced(flag);
      if (flag) setArrival('open');
    });
    const load = async () => {
      const [seen, day, reduce] = await Promise.all([
        SecureStore.getItemAsync(WELCOME).catch(() => '1'),
        SecureStore.getItemAsync(GREETED_ON_KEY).catch(() => null),
        AccessibilityInfo.isReduceMotionEnabled().catch(() => true),
      ]);
      if (disposed) return;
      greeted.current = day;
      const flag = changed ?? reduce;
      setReduced(flag);
      setArrival(previous => previous === 'pending' ? entrance(!!seen, flag) : previous);
    };
    void load();
    const safe = setTimeout(() => {
      setReduced(value => value ?? true);
      setArrival(previous => previous === 'pending' ? 'open' : previous);
    }, 1600);
    return () => { disposed = true; clearTimeout(safe); app.remove(); motion.remove(); };
  }, []);

  const speak = useCallback(() => {
    const day = localDay(new Date());
    if (!maySpeak.current || !shouldGreet(greeted.current, day)) return;
    greeted.current = day;
    greeting.play();
    void SecureStore.setItemAsync(GREETED_ON_KEY, day).catch(() => undefined);
  }, [greeting]);

  const finish = useCallback(() => {
    setArrival('open');
    void SecureStore.setItemAsync(WELCOME, '1').catch(() => undefined);
  }, []);

  const interrupt = useCallback(() => {
    maySpeak.current = false;
    greeting.pause();
    if (arrival !== 'open') finish();
  }, [arrival, finish, greeting]);

  useEffect(() => {
    if (!foreground) { greeting.pause(); return; }
    if (arrival === 'pending' || arrival === 'guardian') return;
    const timer = setTimeout(() => {
      if (arrival === 'quick') finish();
      if (voice.phase === 'idle') speak();
    }, arrival === 'quick' ? 960 : 350);
    return () => clearTimeout(timer);
  }, [arrival, foreground, finish, speak, greeting, voice.phase]);

  return (
    <View style={{flex: 1, backgroundColor: '#000', paddingTop: insets.top, paddingBottom: insets.bottom}}>
      <Shop />
      <Districts arrival={arrival} reduced={reduced !== false} foreground={foreground}
        greet={speak} finish={finish} interrupt={interrupt} speaking={greetingStatus.playing}
        replay={() => { interrupt(); setArrival('guardian'); }}
        google={auth.status === 'signed_out' ?
          <GoogleButton onPress={() => { interrupt(); void auth.signIn('google'); }} /> : null}
        browse={() => { interrupt(); driver.show({kind: 'shop', query: ''}); }} />
    </View>
  );
}
