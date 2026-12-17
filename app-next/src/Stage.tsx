import { useAudioPlayer } from 'expo-audio';
import * as SecureStore from 'expo-secure-store';
import { useCallback, useEffect, useReducer, useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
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

/**
 * The whole first version of the new app (NEW_APP_PLAN.md, milestone 1): a black stage,
 * Roxi, and one button. She greets the member when the app opens and leaves; the button
 * calls her and starts a conversation; she stays while they talk and leaves when it ends.
 */
export function Stage() {
  const insets = useSafeAreaInsets();
  const auth = useAuth();
  const voice = useRoxi();
  const [presence, dispatch] = useReducer(next, HIDDEN);
  const talking = voice.phase === 'starting' || voice.phase === 'live';
  const wasTalking = useRef(false);
  const greeting = useAudioPlayer(GREETING);
  /** True while she is still on the greeting she gives as the app opens; the button ends it. */
  const opening = useRef(true);
  const lastGreetedOn = useRef<string | null>(null);

  // The greeting: she appears as the app opens.
  useEffect(() => dispatch({ type: 'call' }), []);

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

  // Once she starts leaving after the opening greeting, later arrivals are calls, never the greeting.
  // ('hidden' would not do: the stage starts hidden, before her first arrival.)
  useEffect(() => {
    if (presence.phase === 'leaving') opening.current = false;
  }, [presence.phase]);

  // After the greeting she leaves on her own, unless the member started talking to her.
  useEffect(() => {
    if (presence.phase !== 'idle' || talking) return undefined;
    const timer = setTimeout(() => dispatch({ type: 'dismiss' }), timing.greetingStayMs);
    return () => clearTimeout(timer);
  }, [presence.phase, talking]);

  // When a conversation ends, she leaves.
  useEffect(() => {
    if (wasTalking.current && !talking) dispatch({ type: 'dismiss' });
    wasTalking.current = talking;
  }, [talking]);

  const onButton = useCallback(() => {
    // Pressing the button is the member speaking first: her recorded hello stops.
    opening.current = false;
    greeting.pause();
    if (buttonCalls(presence)) {
      dispatch({ type: 'call' });
      void voice.start();
      return;
    }
    if (talking) voice.end();
    dispatch({ type: 'dismiss' });
  }, [presence, talking, voice, greeting]);

  const calls = buttonCalls(presence);
  const lastLine = voice.lines.filter((l) => l.who !== 'you').at(-1)?.text;
  const byPhase: Record<typeof voice.phase, string | null> = {
    idle: null,
    unsupported: null,
    starting: S.connecting,
    live: lastLine ?? S.listening,
  };
  const status = voice.note ?? byPhase[voice.phase];
  const needsSignIn = auth.status === 'signed_out' && voice.note === S.signIn;

  return (
    <View style={styles.root}>
      <RoxiVideo
        phase={presence.phase}
        onAppeared={() => dispatch({ type: 'appeared' })}
        onLeft={() => dispatch({ type: 'left' })}
        onGreetMoment={onGreetMoment}
      />
      {auth.status === 'signed_out' ? (
        <View style={[styles.top, { paddingTop: insets.top + space[4] }]}>
          <GoogleButton onPress={() => void auth.signIn('google')} />
        </View>
      ) : null}
      <View style={[styles.bottom, { paddingBottom: insets.bottom + space[5] }]}>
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
            style={({ pressed }) => [styles.roxi, pressed && styles.pressed]}
          >
            <Text style={styles.roxiText}>{calls ? S.roxiName : S.close}</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const PRESSED_SCALE = 0.96;

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.void },
  top: { position: 'absolute', top: 0, right: 0, paddingRight: space[5] },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center', gap: space[4], paddingHorizontal: space[5] },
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
