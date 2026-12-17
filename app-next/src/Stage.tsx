import { useAudioPlayer } from 'expo-audio';
import * as SecureStore from 'expo-secure-store';
import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import * as WebBrowser from 'expo-web-browser';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SERVER_URL } from '../../mobile/src/core/env';
import { Districts } from './market/Districts';
import { useAuth } from '../../mobile/src/business/auth';
import { useRoxi } from '../../mobile/src/roxi/voice-context';
import { BUTTON_RADIUS, BUTTON_SIZE, color, radius, space, timing, type } from './design/tokens';
import { GoogleButton } from './GoogleButton';
import { GREETED_ON_KEY, localDay, shouldGreet } from './roxi/greeting';
import { RoxiVideo } from './roxi/RoxiVideo';
import { buttonCalls, HIDDEN, next } from './roxi/presence';
import { S } from './strings';

/** Her once-a-day spoken greeting (roxi/greeting.ts), made with her ElevenLabs voice. */
const GREETING = require('../assets/roxi/roxi-greeting.mp3');

/** Only mount the players for the current scene. Roxi's greeting still runs first. */
export function Stage() {
  const insets = useSafeAreaInsets();
  const auth = useAuth();
  const voice = useRoxi();
  const [presence, dispatch] = useReducer(next, next(HIDDEN, { type: 'call' }));
  const [browsing, setBrowsing] = useState(false);
  const [openError, setOpenError] = useState(false);
  const [firstVisit, setFirstVisit] = useState(true);
  const browserLock = useRef(false);
  const talking = voice.phase === 'starting' || voice.phase === 'live';
  const wasTalking = useRef(false);
  const greeting = useAudioPlayer(GREETING);
  /** True while she is still on the greeting she gives as the app opens; the buttons end it. */
  const opening = useRef(true);
  const lastGreetedOn = useRef<string | null>(null);

  // Which day she last greeted out loud on this phone. Unreadable storage counts as never.
  useEffect(() => {
    SecureStore.getItemAsync(GREETED_ON_KEY).then((day) => { lastGreetedOn.current = day; }, () => undefined);
  }, []);

  // As she stands clear in her arrival, she says hello: only on the opening greeting, once a day.
  const onGreetMoment = useCallback(() => {
    const today = localDay(new Date());
    if (!opening.current || !shouldGreet(lastGreetedOn.current, today)) return;
    lastGreetedOn.current = today;
    void greeting.seekTo(0);
    greeting.play();
    SecureStore.setItemAsync(GREETED_ON_KEY, today).catch(() => undefined);
  }, [greeting]);

  /** The member acted first (Roxi or Mercadito button): the opening greeting is over, her hello stops. */
  const endOpening = useCallback(() => {
    opening.current = false;
    greeting.pause();
  }, [greeting]);

  // Once she starts leaving after the opening greeting, later arrivals are calls, never the greeting.
  // ('hidden' would not do before her first arrival; the stage now starts on it, but stays safe.)
  useEffect(() => {
    if (presence.phase === 'leaving') opening.current = false;
  }, [presence.phase]);

  const market = presence.phase === 'hidden' && !talking;

  const browse = async () => {
    if (browserLock.current) return;
    browserLock.current = true;
    setBrowsing(true);
    setOpenError(false);
    try {
      await WebBrowser.openBrowserAsync(`${SERVER_URL}/mercadito`);
    } catch {
      setOpenError(true);
    } finally {
      browserLock.current = false;
      setBrowsing(false);
    }
  };

  // Hand the greeting to the district presenter at the full-body match pose. Calls still use the departure clip.
  useEffect(() => {
    if (presence.phase !== 'idle' || talking) return undefined;
    const timer = setTimeout(() => {
      if (opening.current) {
        endOpening();
        dispatch({ type: 'market' });
      } else dispatch({ type: 'dismiss' });
    }, opening.current ? 340 : timing.greetingStayMs);
    return () => clearTimeout(timer);
  }, [presence.phase, talking, endOpening]);

  // When a conversation ends, she leaves.
  useEffect(() => {
    if (wasTalking.current && !talking) dispatch({ type: 'dismiss' });
    wasTalking.current = talking;
  }, [talking]);

  const onButton = useCallback(() => {
    endOpening();
    if (buttonCalls(presence)) {
      if (market) setFirstVisit(false);
      setOpenError(false);
      dispatch({ type: 'call' });
      void voice.start();
      return;
    }
    if (talking) voice.end();
    dispatch({ type: 'dismiss' });
  }, [presence, talking, voice, market, endOpening]);

  const calls = buttonCalls(presence);
  const lastLine = voice.lines.filter((l) => l.who !== 'you').at(-1)?.text;
  const byPhase: Record<typeof voice.phase, string | null> = {
    idle: null,
    unsupported: null,
    starting: S.connecting,
    live: lastLine ?? S.listening,
  };
  const status = market && openError ? S.marketError : voice.note ?? byPhase[voice.phase];
  const needsSignIn = auth.status === 'signed_out' && voice.note === S.signIn;

  return (
    <View style={[styles.root, market && { paddingTop: insets.top + (auth.status === 'signed_out' ? 60 : space[2]) }]}>
      {market ? <Districts firstVisit={firstVisit} browsing={browsing} browse={() => void browse()} /> :
        <RoxiVideo
          phase={presence.phase}
          onAppeared={() => dispatch({ type: 'appeared' })}
          onLeft={() => dispatch({ type: 'left' })}
          onGreetMoment={onGreetMoment}
        />}
      {auth.status === 'signed_out' ? (
        <View style={[styles.top, { paddingTop: insets.top + space[4] }]}>
          <GoogleButton onPress={() => void auth.signIn('google')} />
        </View>
      ) : null}
      <View style={[styles.bottom, !market && styles.overlay, { paddingBottom: insets.bottom + (market ? space[3] : space[5]) }]}>
        {status ? <Text style={styles.status} numberOfLines={3}>{status}</Text> : null}
        {needsSignIn ? (
          <Pressable accessibilityRole="button" onPress={() => void auth.signIn()} style={styles.pill}>
            <Text style={styles.pillText}>{S.signInButton}</Text>
          </Pressable>
        ) : null}
        <View style={styles.row}>
          {voice.phase === 'live' ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={voice.muted ? S.unmute : S.mute}
              onPress={() => voice.setMuted(!voice.muted)}
              style={[styles.pill, voice.muted && styles.pillOn]}
            >
              <Text style={styles.pillText}>{voice.muted ? S.unmute : S.mute}</Text>
            </Pressable>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={calls ? S.roxiCall : S.roxiEnd}
            onPress={onButton}
            style={({ pressed }) => [styles.roxi, market && styles.compact, pressed && styles.pressed]}
          >
            <Text style={styles.roxiText}>{calls ? S.roxiName : S.close}</Text>
          </Pressable>
          {!talking && (
            <Pressable accessibilityRole="button" disabled={browsing}
              onPress={() => { if (market) { void browse(); return; } endOpening(); dispatch({ type: 'market' }); }}
              style={({ pressed }) => [styles.market, market && styles.enter, pressed && styles.pressed]}>
              <Text style={market ? styles.enterText : styles.marketText}>
                {market ? S.enterMarket : S.market}
              </Text>
              <Text style={market ? styles.enterText : styles.marketText} accessible={false}>›</Text>
            </Pressable>
          )}
        </View>
      </View>
    </View>
  );
}

const PRESSED_SCALE = 0.96;

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.void },
  top: { position: 'absolute', top: 0, right: 0, paddingRight: space[5], zIndex: 1 },
  overlay: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  market: { minHeight: 54, flexShrink: 1, borderRadius: radius.pill, paddingHorizontal: space[5], gap: space[3], borderWidth: 1, borderColor: color.metalSoft, backgroundColor: color.glass, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  marketText: { flexShrink: 1, fontSize: type.status, color: color.metal },
  compact: { width: 54, height: 54 },
  enter: { backgroundColor: '#E4C488', borderColor: color.metal },
  enterText: { flexShrink: 1, fontSize: type.status, color: color.void, fontWeight: '600' },
  bottom: { alignItems: 'center', gap: space[4], paddingHorizontal: space[5] },
  status: { color: color.text, fontSize: type.status, lineHeight: type.statusLine, textAlign: 'center', backgroundColor: color.glass, borderRadius: radius.panel, paddingHorizontal: space[4], paddingVertical: space[3], overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space[4] },
  roxi: {
    width: BUTTON_SIZE,
    height: BUTTON_SIZE,
    borderRadius: BUTTON_RADIUS,
    borderWidth: 1,
    borderColor: color.metal,
    backgroundColor: color.glass,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roxiText: { color: color.metal, fontSize: type.button, letterSpacing: 1 },
  pressed: { transform: [{ scale: PRESSED_SCALE }] },
  pill: { borderRadius: radius.pill, borderWidth: 1, borderColor: color.metalSoft, backgroundColor: color.glass, paddingHorizontal: space[5], paddingVertical: space[3] },
  pillOn: { borderColor: color.metal },
  pillText: { color: color.text, fontSize: type.pill },
});
