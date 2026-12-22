import { setAudioModeAsync, useAudioPlayer } from 'expo-audio';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, BackHandler, Linking, Pressable, StatusBar, StyleSheet, Text, Vibration, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { failed } from '../alerts/health';
import { forget, mayAlert, mayBeExact, remind } from '../alerts/local';
import { press } from '../hub/feel';
import { Icon } from '../hub/icons';
import { Choice, Field, Gold, Heading, Note, Quiet, Room, Slab } from '../hub/kit';
import { ink, words } from '../hub/material';
import { whatsapp } from '../hub/outside';
import type { ToolProps } from '../hub/registry';
import { useLocal } from '../local/store';
import { H } from '../words/hubs';
import { RESCUE as W } from '../words/moments';
import { RINGS_FOR, callAt, clock, initials, stateOf, type Asked } from './rescueFacts';

/**
 * "Llamada de rescate": the phone rings as if somebody called, to leave a date, a meeting or a ride
 * without explaining. With the phone locked it is one of the phone's own alerts, with the same tune.
 */
const ID = 'rescate';
/** Where the alert leads: this screen, which then sees that it is ringing (src/roxi/driver.ts). */
const PATH = '/violeta/llamada';
const SHAKE = [0, 900, 700];
const TICK_MS = 1000;
/** The screen takes the call this long before the alert, so that only one of the two rings. */
const EARLY_MS = 700;
const OTHER = 'other';
type When = keyof typeof W.whens;
const WHENS = [0, 1, 3, 5, 10] as const satisfies readonly When[];
type Step = 'choose' | 'waiting' | 'ringing' | 'talking' | 'after';

const START: Record<ReturnType<typeof stateOf>, Step> = { none: 'choose', gone: 'choose', waiting: 'waiting', ringing: 'ringing' };

export function Rescue({ onBack, open }: ToolProps) {
  const [asked, setAsked] = useLocal<Asked>('rescate', { who: W.callers[0], at: null });
  const [step, setStep] = useState<Step>(() => START[stateOf(asked, Date.now())]);
  const [who, setWho] = useState<string>(W.callers[0]);
  const [other, setOther] = useState('');
  const [when, setWhen] = useState<When>(1);
  const [alerts, setAlerts] = useState(true);
  const caller = asked.who;

  const end = useCallback((next: Step) => { void forget(ID); setAsked((before) => ({ ...before, at: null })); setStep(next); }, [setAsked]);
  const start = async () => {
    const name = (who === OTHER ? other.trim() : who) || W.callers[0];
    const at = callAt(Date.now(), when);
    press();
    setAsked({ who: name, at });
    if (when === 0) return setStep('ringing');
    setStep('waiting');
    const may = await mayAlert(true);
    setAlerts(may);
    if (!may) return;
    await mayBeExact();
    await remind({ id: ID, channel: 'rescue', title: name, body: W.incoming, path: PATH, when: { kind: 'once', at: new Date(at) } });
  };

  // While the app is in front it rings here; in a pocket, the phone's own alert does.
  useEffect(() => {
    if (step !== 'waiting' || asked.at === null) return undefined;
    const at = asked.at;
    const look = () => {
      if (AppState.currentState !== 'active' || Date.now() < at - EARLY_MS) return;
      void forget(ID);
      setStep('ringing');
    };
    const watch = setInterval(look, 250);
    const back = AppState.addEventListener('change', look);
    return () => { clearInterval(watch); back.remove(); };
  }, [asked.at, step]);

  if (step === 'ringing') return <Ringing who={caller} answer={() => setStep('talking')} decline={() => end('after')} />;
  if (step === 'talking') return <Talking who={caller} hangUp={() => end('after')} />;
  if (step === 'waiting' && asked.at !== null) {
    return (
      <Room title={W.waiting(caller, new Date(asked.at).toLocaleTimeString('es-NI', { hour: 'numeric', minute: '2-digit' }))} line={W.waitingLine} onBack={onBack} footer={<Quiet label={W.cancel} onPress={() => end('choose')} />}>
        {alerts ? null : <><Note tone="warn">{W.noAlerts}</Note><Quiet label={W.openSettings} icon="bell" onPress={() => void Linking.openSettings()} /></>}
        <Script />
      </Room>
    );
  }
  if (step === 'after') {
    return (
      <Room title={W.after} line={W.afterHelp} onBack={onBack} footer={<Gold label={W.again} icon="phone" onPress={() => setStep('choose')} />}>
        <Quiet label={W.real} icon="share" onPress={() => void whatsapp(W.realWords)} />
        <Quiet label={W.emergency} icon="shield" onPress={() => open('emergency')} />
      </Room>
    );
  }
  return (
    <Room title={W.title} line={W.line} onBack={onBack} footer={<Gold label={W.start} icon="phone" onPress={() => void start()} />}>
      <Choice label={W.who} options={[...W.callers.map((name) => ({ value: name as string, label: name })), { value: OTHER, label: W.other }]} value={who} onChange={setWho} />
      {who === OTHER ? <Field label={W.other} value={other} maxLength={30} autoCapitalize="words" onChangeText={setOther} /> : null}
      <Choice label={W.when} options={WHENS.map((minutes) => ({ value: String(minutes), label: W.whens[minutes] }))} value={String(when)} onChange={(value) => setWhen(Number(value) as When)} />
      <Script />
      <Quiet label={W.real} icon="share" onPress={() => void whatsapp(W.realWords)} />
    </Room>
  );
}

const Script = () => (
  <Slab>
    <Heading>{W.say}</Heading>
    {W.lines.map((line) => <Text key={line} style={words.body}>«{line}»</Text>)}
    <Text style={words.soft}>{W.afterLine}</Text>
  </Slab>
);

/** The screen of a call: the name, large, and the two buttons where every phone has them. */
function Call({ who, line, children }: { who: string; line: string; children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  // Going back does not end a call on any phone.
  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => back.remove();
  }, []);
  return (
    <View style={[styles.call, { paddingTop: insets.top + 74, paddingBottom: insets.bottom + 54 }]}>
      <StatusBar hidden />
      <Text style={styles.line}>{line}</Text>
      <Text accessibilityRole="header" adjustsFontSizeToFit numberOfLines={1} style={styles.name}>{who}</Text>
      <Text style={styles.line}>{W.mobile}</Text>
      <View style={styles.face}><Text style={styles.letters}>{initials(who)}</Text></View>
      <View style={styles.space} />
      {children}
    </View>
  );
}

function Ringing({ who, answer, decline }: { who: string; answer: () => void; decline: () => void }) {
  const tune = useAudioPlayer(require('../../assets/sound/llamada.mp3'));
  const leave = useRef(decline);
  leave.current = decline;
  useEffect(() => {
    setAudioModeAsync({ playsInSilentMode: true }).catch((error: unknown) => failed(error, 'ring'));
    tune.volume = 1;
    tune.play();
    Vibration.vibrate(SHAKE, true);
    const enough = setTimeout(() => leave.current(), RINGS_FOR);
    return () => { clearTimeout(enough); Vibration.cancel(); try { tune.pause(); } catch { /* The player was already let go with the screen. */ } };
  }, [tune]);
  return (
    <Call who={who} line={W.incoming}>
      <View style={styles.buttons}>
        <Round label={W.decline} color="#D8402F" turn onPress={decline} />
        <Round label={W.answer} color="#2FA35B" onPress={answer} />
      </View>
    </Call>
  );
}

function Talking({ who, hangUp }: { who: string; hangUp: () => void }) {
  const [seconds, setSeconds] = useState(0);
  const [line, setLine] = useState(0);
  useEffect(() => {
    const count = setInterval(() => setSeconds((before) => before + 1), TICK_MS);
    return () => clearInterval(count);
  }, []);
  return (
    <Call who={who} line={clock(seconds)}>
      <Pressable accessibilityRole="button" accessibilityHint={W.next} onPress={() => setLine((before) => (before + 1) % W.lines.length)} style={styles.script}><Text style={styles.prompt}>{W.lines[line]}</Text></Pressable>
      <View style={styles.buttons}><Round label={W.hangUp} color="#D8402F" turn onPress={hangUp} /></View>
    </Call>
  );
}

const Round = ({ label, color, turn = false, onPress }: { label: string; color: string; turn?: boolean; onPress: () => void }) => (
  <Pressable accessibilityRole="button" accessibilityLabel={label} onPressIn={press} onPress={onPress} style={styles.way}>
    {({ pressed }) => (
      <>
        <View style={[styles.round, { backgroundColor: color }, pressed && styles.down]}><View style={turn ? styles.hung : null}><Icon name="phone" size={32} tint="#FFFFFF" weight={1.9} /></View></View>
        <Text style={styles.roundLabel}>{label}</Text>
      </>
    )}
  </Pressable>
);

const FACE = 128;
const ROUND = 76;
const styles = StyleSheet.create({
  call: { flex: 1, alignItems: 'center', backgroundColor: '#0B0E13', backgroundImage: 'linear-gradient(180deg, #1C2430 0%, #10151D 46%, #0A0D12 100%)' },
  line: { fontSize: 17, lineHeight: 24, color: 'rgba(255,255,255,0.72)', fontVariant: ['tabular-nums'] },
  name: { fontSize: 40, lineHeight: 52, color: '#FFFFFF', fontWeight: '400', paddingHorizontal: 24 },
  face: { width: FACE, height: FACE, borderRadius: FACE / 2, marginTop: 34, alignItems: 'center', justifyContent: 'center', backgroundColor: '#3A4658' },
  letters: { fontSize: 46, color: '#E8EDF5', fontWeight: '300' },
  space: { flex: 1 },
  script: { paddingHorizontal: 34, paddingVertical: 20 },
  prompt: { fontSize: 15, lineHeight: 22, textAlign: 'center', color: 'rgba(255,255,255,0.62)' },
  buttons: { flexDirection: 'row', justifyContent: 'space-evenly', alignSelf: 'stretch' },
  way: { alignItems: 'center', gap: 10, minWidth: 110 },
  round: { width: ROUND, height: ROUND, borderRadius: ROUND / 2, alignItems: 'center', justifyContent: 'center' },
  hung: { transform: [{ rotate: '135deg' }] },
  down: { transform: [{ scale: 0.94 }] },
  roundLabel: { fontSize: 15, color: 'rgba(255,255,255,0.85)' },
});
