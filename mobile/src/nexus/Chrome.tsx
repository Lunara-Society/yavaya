/* eslint-disable ts-patterns/no-magic-numbers -- a style and motion table: the home's chrome measures and timings, each named once below */
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { greetingFor } from './greeting';
import { hourNow } from './world/daylight';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOut } from 'react-native-reanimated';
import { Icon, type IconName } from '../design/icons';
import { cue } from '../motion/cues';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from '../business/auth';
import { WORDMARK } from './art';
import { Guardian } from './Guardian';
import { Assemble, Dissolve } from '../render/materialize';
import type { Mode } from './gravity';
import { GLASS, GOLD, INK, LABEL_SHADOW, NX } from './theme';
import { guardianSpot } from './introClock';

const WORD_RATIO = 146 / 790;

/** The top of the home: menu, the Guardian over the gold YAVAYA, the bell and the member. */
export function TopBar({ top, onBell, onMember }: { top: number; onBell: () => void; onMember: () => void }) {
  const { member } = useAuth();
  const initial = member?.firstName?.trim().charAt(0).toUpperCase() ?? '';
  // Where the Guardian stands on screen: the intro film flies the launch Guardian here (AX-D079).
  const spotRef = useRef<ComponentRef<typeof View>>(null);
  const measureSpot = () => spotRef.current?.measureInWindow((x: number, y: number, w: number, h: number) => {
    if (w > 0) guardianSpot.value = { x: x + w / 2, y: y + h / 2, size: w };
  });
  return (
    <View pointerEvents="box-none" style={[styles.top, { top }]}>
      <View style={styles.round} />
      <View style={styles.logo} pointerEvents="none" accessibilityRole="header" accessibilityLabel="Yavaya">
        <View ref={spotRef} onLayout={measureSpot} collapsable={false}>
          <Guardian size={NX.logoGuardian} />
        </View>
        <Image source={WORDMARK} style={{ width: NX.logoWord, height: NX.logoWord * WORD_RATIO, marginTop: -6 }} resizeMode="contain" />
      </View>
      <View style={styles.right}>
        <RoundButton icon="bell" label="Avisos" hint="Tus avisos de Yavaya" onPress={onBell} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={member ? `Tu cuenta, ${member.firstName}` : 'Entrar a tu cuenta'}
          onPress={() => {
            cue('tap');
            onMember();
          }}
          style={styles.member}
        >
          {initial ? <Text style={styles.initial}>{initial}</Text> : <Icon name="user" size={20} tint={GOLD.ink} />}
        </Pressable>
      </View>
    </View>
  );
}

function RoundButton({ icon, label, hint, onPress }: { icon: IconName; label: string; hint: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      onPress={() => {
        cue('tap');
        onPress();
      }}
      style={styles.round}
    >
      <Icon name={icon} size={22} tint={INK.text} />
    </Pressable>
  );
}

/**
 * "Hola, <name>" from the signed-in member (no name when nobody is signed in).
 * It greets, then withdraws so the room breathes (owner's review: elements
 * appear when relevant and withdraw when not, AX-D060).
 */
export function Greeting({ top, visible }: { top: number; visible: boolean }) {
  const { member } = useAuth();
  // Once a day, not every time the home comes back (owner's review of the 0.8.0 video, AX-D062).
  const [shown, setShown] = useState(false);
  useEffect(() => {
    let alive = true;
    let id: ReturnType<typeof setTimeout> | undefined;
    void greetToday().then((yes) => {
      if (!alive || !yes) return;
      setShown(true);
      id = setTimeout(() => setShown(false), GREETING_MS);
    });
    return () => {
      alive = false;
      if (id) clearTimeout(id);
    };
  }, []);
  if (!visible || !shown) return null;
  return (
    <Animated.View entering={FadeInDown.duration(600).delay(250)} exiting={FadeOut.duration(200)} pointerEvents="none" style={[styles.greeting, { top }]}>
      <Text style={[styles.hello, LABEL_SHADOW]} accessibilityRole="header">
        <Text style={{ color: GOLD.ink }}>{greetingFor(hourNow())}</Text>
        {member?.firstName ? <Text style={{ color: GOLD.ink }}>, </Text> : null}
        {member?.firstName ? <Text style={{ color: '#FFF6E2' }}>{member.firstName}</Text> : null}
      </Text>
      <Text style={[styles.ask, LABEL_SHADOW]}>¿Qué necesitas hoy?</Text>
    </Animated.View>
  );
}

const GREETED_KEY = 'yavaya.greeted.day';
/** In this run the greeting is decided once; across runs, the day it was last shown is kept. */
let decided: Promise<boolean> | null = null;
/** Whether to greet now: the first time the home appears on a calendar day. */
function greetToday(): Promise<boolean> {
  if (decided) return Promise.resolve(false);
  decided = (async () => {
    const today = new Date().toDateString();
    try {
      const last = await AsyncStorage.getItem(GREETED_KEY);
      if (last === today) return false;
      await AsyncStorage.setItem(GREETED_KEY, today);
    } catch {
      /* without storage, greet once per run */
    }
    return true;
  })();
  return decided;
}

/** How long the greeting stays before it withdraws. */
const GREETING_MS = 6000;

/** Roxi introduces herself for a few seconds, then folds into a small chip that still opens her. */
export function RoxiCard({ top, width, visible, onPress }: { top: number; width: number; visible: boolean; onPress: () => void }) {
  const [open, setOpen] = useState(true);
  useEffect(() => {
    const id = setTimeout(() => setOpen(false), NX.roxiCardShowMs);
    return () => clearTimeout(id);
  }, []);
  if (!visible) return null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Roxi. Te acompaño. Explora, publica, conecta y haz más en cualquier distrito de Yavaya."
      accessibilityHint="Habla con Roxi"
      onPress={() => {
        cue('roxi');
        onPress();
      }}
      style={[styles.cardWrap, { top }]}
    >
      {open ? (
        <Animated.View key="card" entering={Assemble} exiting={Dissolve} style={[styles.card, { width: width * NX.roxiCardW }]}>
          <Text style={styles.cardTitle}>ROXI</Text>
          <Text style={styles.cardText}>Te acompaño. Explora, publica, conecta y haz más en cualquier distrito de Yavaya.</Text>
        </Animated.View>
      ) : (
        <Animated.View key="chip" entering={FadeIn.duration(300)} style={styles.chip}>
          <View style={styles.chipDot} />
          <Text style={styles.chipText}>ROXI</Text>
        </Animated.View>
      )}
    </Pressable>
  );
}

const MODES: readonly { mode: Mode; icon: IconName; label: string; hint: string }[] = [
  { mode: 'nexus', icon: 'layers', label: 'Nexus', hint: 'Los distritos alrededor de Roxi' },
  { mode: 'atlas', icon: 'map', label: 'Atlas', hint: 'El globo y el mapa' },
  { mode: 'directo', icon: 'grid', label: 'Directo', hint: 'Todos los distritos en una cuadrícula fija' },
];

/**
 * Nexus, Atlas and Directo: three states of the same room, as one slim switch
 * under the wordmark, so the bottom keeps one bar (AX-D072).
 */
export function ModeSwitch({ top, mode, onMode }: { top: number; mode: Mode; onMode: (m: Mode) => void }) {
  return (
    <View pointerEvents="box-none" style={[styles.switchWrap, { top }]}>
      <View style={styles.switch} accessibilityRole="tablist">
        {MODES.map((m) => {
          const on = m.mode === mode;
          return (
            <Pressable
              key={m.mode}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              accessibilityLabel={m.label}
              accessibilityHint={m.hint}
              hitSlop={SWITCH_SLOP}
              onPress={() => {
                cue('tap');
                onMode(m.mode);
              }}
              style={[styles.switchItem, on && styles.switchOn]}
            >
              <Text maxFontSizeMultiplier={1.2} style={[styles.switchLabel, { color: on ? GOLD.light : INK.secondary }]}>{m.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** Each switch word is short, so its touch area grows past the slim pill to a full finger. */
const SWITCH_SLOP = { top: 10, bottom: 10, left: 2, right: 2 } as const;

/** The ATLAS tag under the globe, and in Atlas the way into the full map. */
export function AtlasControls({ mode, globeX, globeY, bottom, goText, onAtlas, onMap }: { mode: Mode; globeX: number; globeY: number; bottom: number; goText: string | null; onAtlas: () => void; onMap: () => void }) {
  if (mode === 'atlas') {
    return (
      <Animated.View entering={FadeInDown.duration(400).delay(400)} exiting={FadeOut.duration(150)} pointerEvents="box-none" style={[styles.mapWrap, { bottom }]}>
        <Text style={[styles.atlasLead, LABEL_SHADOW]}>Centroamérica y México en el mapa de Yavaya.</Text>
        {goText ? <Text style={[styles.goText, LABEL_SHADOW]}>{goText}</Text> : null}
        <Pressable accessibilityRole="button" accessibilityLabel="Abrir el mapa" onPress={() => { cue('open'); onMap(); }} style={styles.mapButton}>
          <Icon name="map" size={20} tint="#120B02" />
          <Text style={styles.mapButtonText}>Abrir el mapa</Text>
        </Pressable>
      </Animated.View>
    );
  }
  // The globe and the Atlas tab open Atlas; the separate ATLAS button is gone (owner's review, AX-D062).
  return null;
}

const styles = StyleSheet.create({
  top: { position: 'absolute', left: NX.side - 6, right: NX.side - 6, height: NX.topBar, flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  round: { width: 46, height: 46, alignItems: 'center', justifyContent: 'center', borderRadius: 23 },
  logo: { position: 'absolute', left: 0, right: 0, top: -6, alignItems: 'center' },
  right: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  member: {
    width: 42, height: 42, borderRadius: 21, marginTop: 2, alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#0B0906', borderWidth: 1, borderColor: 'rgba(255,255,255,0.16)',
  },
  initial: { fontFamily: 'Cinzel_700Bold', fontSize: 18, color: GOLD.ink },
  greeting: { position: 'absolute', left: NX.side },
  hello: { fontFamily: 'Geist_500Medium', fontSize: 30, lineHeight: 36, letterSpacing: -0.4 },
  ask: { fontFamily: 'Geist_400Regular', fontSize: 15, lineHeight: 20, color: INK.text },
  cardWrap: { position: 'absolute', left: NX.side },
  card: {
    padding: 12, borderRadius: 16, backgroundColor: 'rgba(6,8,14,0.72)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)',
  },
  cardTitle: { fontFamily: 'Cinzel_700Bold', fontSize: 14, letterSpacing: 2, color: GOLD.ink, marginBottom: 4 },
  cardText: { fontFamily: 'Geist_400Regular', fontSize: 13, lineHeight: 18, color: INK.text },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 8, height: 44, paddingHorizontal: 14, borderRadius: 22,
    backgroundColor: 'rgba(6,8,14,0.72)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)',
  },
  chipDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: GOLD.light },
  chipText: { fontFamily: 'Cinzel_700Bold', fontSize: 13, letterSpacing: 2, color: GOLD.ink },
  switchWrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  switch: {
    flexDirection: 'row', width: NX.modeSwitchW, height: NX.modeSwitch, borderRadius: NX.modeSwitch / 2, padding: 2, gap: 2,
    backgroundColor: 'rgba(8,6,4,0.55)', borderWidth: 1, borderColor: 'rgba(238,220,182,0.18)',
  },
  switchItem: { flex: 1, alignItems: 'center', justifyContent: 'center', borderRadius: NX.modeSwitch / 2 - 2 },
  switchOn: { backgroundColor: 'rgba(240,146,12,0.14)', borderWidth: 1, borderColor: 'rgba(250,210,110,0.6)' },
  switchLabel: { fontFamily: 'Geist_600SemiBold', fontSize: 11, letterSpacing: 1.2, textTransform: 'uppercase' },
  atlasTag: {
    position: 'absolute', width: 96, height: 32, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    borderRadius: 16, backgroundColor: 'rgba(6,5,3,0.75)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)',
  },
  atlasText: { fontFamily: 'Geist_600SemiBold', fontSize: 12, letterSpacing: 1.6, color: INK.text },
  mapWrap: { position: 'absolute', left: NX.side, right: NX.side, alignItems: 'center', gap: 10 },
  goText: { fontFamily: 'GeistMono_400Regular', fontSize: 13, lineHeight: 18, color: GOLD.ink, textAlign: 'center' },
  atlasLead: { fontFamily: 'Geist_400Regular', fontSize: 14, lineHeight: 20, color: INK.text, textAlign: 'center' },
  mapButton: {
    flexDirection: 'row', alignItems: 'center', gap: 8, height: 50, paddingHorizontal: 22, borderRadius: 25,
    // Polished gold that sits on the room with a contact shadow, not a bloom of light (AX-D074).
    backgroundColor: GOLD.light, borderWidth: 1, borderColor: 'rgba(255,246,226,0.55)', boxShadow: '0 8px 18px rgba(0,0,0,0.55)',
  },
  mapButtonText: { fontFamily: 'Geist_600SemiBold', fontSize: 16, color: '#120B02' },
});
