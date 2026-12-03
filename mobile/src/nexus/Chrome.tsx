/* eslint-disable ts-patterns/no-magic-numbers -- a style and motion table: the home's chrome measures and timings, each named once below */
import { useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, FadeIn, FadeInDown, FadeOut, useAnimatedProps, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { Icon, type IconName } from '../design/icons';
import { cue } from '../motion/cues';
import { useAuth } from '../business/auth';
import { WORDMARK } from './art';
import { Guardian } from './Guardian';
import type { Mode } from './gravity';
import { GLASS, GOLD, INK, LABEL_SHADOW, NX } from './theme';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const WORD_RATIO = 146 / 790;

/** The top of the home: menu, the Guardian over the gold YAVAYA, the bell and the member. */
export function TopBar({ top, onMenu, onBell, onMember }: { top: number; onMenu: () => void; onBell: () => void; onMember: () => void }) {
  const { member } = useAuth();
  const initial = member?.firstName?.trim().charAt(0).toUpperCase() ?? '';
  return (
    <View pointerEvents="box-none" style={[styles.top, { top }]}>
      <RoundButton icon="menu" label="Menú" hint="Todos los distritos" onPress={onMenu} />
      <View style={styles.logo} pointerEvents="none" accessibilityRole="header" accessibilityLabel="Yavaya">
        <Guardian size={NX.logoGuardian} />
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

/** "Hola, <name>" from the signed-in member (no name when nobody is signed in), and Roxi's voice line. */
export function Greeting({ top, visible }: { top: number; visible: boolean }) {
  const { member } = useAuth();
  if (!visible) return null;
  return (
    <Animated.View entering={FadeInDown.duration(600).delay(250)} exiting={FadeOut.duration(200)} pointerEvents="none" style={[styles.greeting, { top }]}>
      <Text style={[styles.hello, LABEL_SHADOW]} accessibilityRole="header">
        <Text style={{ color: GOLD.ink }}>Hola</Text>
        {member?.firstName ? <Text style={{ color: GOLD.ink }}>, </Text> : null}
        {member?.firstName ? <Text style={{ color: '#FFF6E2' }}>{member.firstName}</Text> : null}
      </Text>
      <Text style={[styles.ask, LABEL_SHADOW]}>¿Qué necesitas hoy?</Text>
      <VoiceLine />
    </Animated.View>
  );
}

const WAVE_W = 150;
const WAVE_H = 18;
const WAVE_STEPS = 48;

/** A thin gold line that carries Roxi's voice: always breathing a little, as if she were about to speak. */
function VoiceLine() {
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withRepeat(withTiming(1, { duration: 4000, easing: Easing.linear }), -1, false);
  }, [t]);
  const props = useAnimatedProps(() => {
    const ph = t.value * Math.PI * 2;
    const pts = Array.from({ length: WAVE_STEPS + 1 }, (_, i) => {
      const u = i / WAVE_STEPS;
      const env = Math.sin(u * Math.PI) ** 2;
      const y = WAVE_H / 2 + env * (Math.sin(u * 22 + ph * 3) * 0.6 + Math.sin(u * 9 - ph * 2) * 0.4) * (WAVE_H * 0.42);
      return `${i === 0 ? 'M' : 'L'}${(u * WAVE_W).toFixed(1)} ${y.toFixed(1)}`;
    });
    return { d: pts.join(' ') };
  });
  return (
    <Svg width={WAVE_W} height={WAVE_H} style={{ marginTop: 6 }}>
      <AnimatedPath animatedProps={props} stroke={GOLD.mid} strokeWidth={1.4} fill="none" />
    </Svg>
  );
}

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
        <Animated.View key="card" entering={FadeIn.duration(500).delay(900)} exiting={FadeOut.duration(260)} style={[styles.card, { width: width * NX.roxiCardW }]}>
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

/** Nexus, Atlas and Directo: three states of the same room. */
export function ModeTabs({ bottom, mode, onMode }: { bottom: number; mode: Mode; onMode: (m: Mode) => void }) {
  return (
    <View pointerEvents="box-none" style={[styles.tabsWrap, { bottom }]}>
      <View style={styles.tabs} accessibilityRole="tablist">
        {MODES.map((m) => {
          const on = m.mode === mode;
          return (
            <Pressable
              key={m.mode}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              accessibilityLabel={m.label}
              accessibilityHint={m.hint}
              onPress={() => {
                cue('tap');
                onMode(m.mode);
              }}
              style={[styles.tab, on && styles.tabOn]}
            >
              <Icon name={m.icon} size={18} tint={on ? GOLD.light : INK.secondary} />
              <Text style={[styles.tabLabel, { color: on ? '#FFF6E2' : INK.secondary }]}>{m.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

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
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Atlas"
      accessibilityHint="Muestra el globo"
      onPress={() => {
        cue('tap');
        onAtlas();
      }}
      style={[styles.atlasTag, { left: globeX - 48, top: globeY + 46 }]}
    >
      <Icon name="location" size={14} tint={GOLD.ink} />
      <Text style={styles.atlasText}>ATLAS</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  top: { position: 'absolute', left: NX.side - 6, right: NX.side - 6, height: NX.topBar, flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  round: { width: 46, height: 46, alignItems: 'center', justifyContent: 'center', borderRadius: 23 },
  logo: { position: 'absolute', left: 0, right: 0, top: -6, alignItems: 'center' },
  right: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  member: {
    width: 42, height: 42, borderRadius: 21, marginTop: 2, alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#0B0906', borderWidth: 1.5, borderColor: 'rgba(250,210,110,0.85)', boxShadow: '0 0 14px rgba(240,146,12,0.5)',
  },
  initial: { fontFamily: 'Cinzel_700Bold', fontSize: 18, color: GOLD.ink },
  greeting: { position: 'absolute', left: NX.side },
  hello: { fontFamily: 'Geist_500Medium', fontSize: 30, lineHeight: 36, letterSpacing: -0.4 },
  ask: { fontFamily: 'Geist_400Regular', fontSize: 15, lineHeight: 20, color: INK.text },
  cardWrap: { position: 'absolute', left: NX.side },
  card: {
    padding: 12, borderRadius: 16, backgroundColor: 'rgba(6,8,14,0.72)', borderWidth: 1, borderColor: 'rgba(110,150,255,0.45)',
    borderTopColor: 'rgba(250,210,110,0.7)', boxShadow: '0 0 22px rgba(80,120,255,0.25)',
  },
  cardTitle: { fontFamily: 'Cinzel_700Bold', fontSize: 14, letterSpacing: 2, color: GOLD.ink, marginBottom: 4 },
  cardText: { fontFamily: 'Geist_400Regular', fontSize: 13, lineHeight: 18, color: INK.text },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 8, height: 44, paddingHorizontal: 14, borderRadius: 22,
    backgroundColor: 'rgba(6,8,14,0.72)', borderWidth: 1, borderColor: 'rgba(250,210,110,0.55)',
  },
  chipDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: GOLD.light, boxShadow: '0 0 10px rgba(250,225,114,0.9)' },
  chipText: { fontFamily: 'Cinzel_700Bold', fontSize: 13, letterSpacing: 2, color: GOLD.ink },
  tabsWrap: { position: 'absolute', left: NX.side + 18, right: NX.side + 18, alignItems: 'center' },
  tabs: {
    flexDirection: 'row', height: NX.tabs, borderRadius: 16, padding: 3, gap: 3, alignSelf: 'stretch',
    backgroundColor: GLASS.fill, borderWidth: 1, borderColor: GLASS.edge,
  },
  tab: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: 13, minHeight: 36 },
  tabOn: { backgroundColor: 'rgba(240,146,12,0.18)', borderWidth: 1, borderColor: 'rgba(250,210,110,0.9)', boxShadow: '0 0 16px rgba(240,146,12,0.55)' },
  tabLabel: { fontFamily: 'Geist_600SemiBold', fontSize: 14 },
  atlasTag: {
    position: 'absolute', width: 96, height: 32, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    borderRadius: 16, backgroundColor: 'rgba(6,5,3,0.75)', borderWidth: 1, borderColor: 'rgba(250,210,110,0.75)',
  },
  atlasText: { fontFamily: 'Geist_600SemiBold', fontSize: 12, letterSpacing: 1.6, color: GOLD.ink },
  mapWrap: { position: 'absolute', left: NX.side, right: NX.side, alignItems: 'center', gap: 10 },
  goText: { fontFamily: 'GeistMono_400Regular', fontSize: 13, lineHeight: 18, color: GOLD.ink, textAlign: 'center' },
  atlasLead: { fontFamily: 'Geist_400Regular', fontSize: 14, lineHeight: 20, color: INK.text, textAlign: 'center' },
  mapButton: {
    flexDirection: 'row', alignItems: 'center', gap: 8, height: 50, paddingHorizontal: 22, borderRadius: 25,
    backgroundColor: GOLD.light, boxShadow: '0 0 26px rgba(250,225,114,0.6)',
  },
  mapButtonText: { fontFamily: 'Geist_600SemiBold', fontSize: 16, color: '#120B02' },
});
