/* eslint-disable ts-patterns/no-magic-numbers -- a style table: the bar's and sheets' measures, each named once in the StyleSheet below */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { BackHandler, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut, SlideInDown, SlideInLeft, SlideOutDown, SlideOutLeft, useAnimatedStyle } from 'react-native-reanimated';
import { INTRO_FULL, introFrame } from './intro';
import { introClock, playIntro } from './introClock';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from '../design/icons';
import { districtAccent, type DistrictId } from '../design/tokens';
import { useConfig } from '../core/config';
import { cue } from '../motion/cues';
import { useNav } from '../navigation/Navigator';
import type { Route } from '../navigation/routes';
import { DRAWER_GROUPS, PUBLISH } from '../aether/data';
import { districtById } from '../districts/registry';
import { Guardian } from './Guardian';
import { emitGuardian } from './guardianMotion';
import type { Mode } from './gravity';
import { GLASS, GOLD, INK, NX } from './theme';

export type SheetKind = 'publish' | 'more' | 'menu' | null;
type ShellState = { mode: Mode; setMode: (m: Mode) => void; sheet: SheetKind; openSheet: (s: SheetKind) => void };
const ShellContext = createContext<ShellState>({ mode: 'nexus', setMode: () => undefined, sheet: null, openSheet: () => undefined });
export const useShell = (): ShellState => useContext(ShellContext);

/**
 * The rebuilt interface's frame (AX-04R): the bottom bar on every place, the
 * Publicar, Más and menu sheets, and the home's mode, shared so "Distritos"
 * can open the home straight in its grid from anywhere.
 */
export function NexusShell({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<Mode>('nexus');
  const [sheet, setSheet] = useState<SheetKind>(null);
  const openSheet = useCallback((s: SheetKind) => {
    if (s) cue('open');
    setSheet(s);
  }, []);
  const value = useMemo(() => ({ mode, setMode, sheet, openSheet }), [mode, sheet, openSheet]);
  const nav = useNav();
  return (
    <ShellContext.Provider value={value}>
      {children}
      {nav.top.name !== 'web' ? <BottomBar /> : null}
      {sheet ? <SheetHost kind={sheet} onClose={() => setSheet(null)} /> : null}
    </ShellContext.Provider>
  );
}

type Item = { key: string; icon: IconName; label: string; hint: string };
const LEFT: readonly Item[] = [
  { key: 'home', icon: 'home', label: 'Inicio', hint: 'Vuelve al inicio' },
  { key: 'search', icon: 'search', label: 'Buscar', hint: 'Busca distritos, anuncios y lugares' },
];
const RIGHT: readonly Item[] = [
  { key: 'publish', icon: 'plus', label: 'Publicar', hint: 'Elige dónde publicar' },
  { key: 'more', icon: 'sliders', label: 'Más', hint: 'Tu cuenta, ajustes y la vista clásica' },
];

/**
 * Inicio, Buscar, the Guardian (Roxi), Publicar and Más, under the thumb on every place. The "Distritos" tab
 * was the same grid as Directo and is gone (owner's review of the 0.8.0 video, AX-D062).
 */
function BottomBar() {
  const nav = useNav();
  const insets = useSafeAreaInsets();
  const { mode, setMode, sheet, openSheet } = useShell();
  const at = nav.top.name;
  // The bar comes last in the intro film (AX-D079).
  const appear = useAnimatedStyle(() => ({ opacity: introFrame(introClock.value.kind, introClock.value.s, introClock.value.skip).nav }));
  const lit: Record<string, boolean> = {
    home: at === 'home' && mode !== 'directo' && !sheet,
    search: at === 'search',
    publish: sheet === 'publish',
    more: sheet === 'more' || at === 'settings',
  };
  const goHome = (m: Mode) => {
    setMode(m);
    if (at !== 'home') nav.home();
  };
  const act: Record<string, () => void> = {
    home: () => goHome('nexus'),
    search: () => nav.push({ name: 'search' }),
    publish: () => openSheet('publish'),
    more: () => openSheet('more'),
  };
  const item = (it: Item) => (
    <Pressable
      key={it.key}
      accessibilityRole="button"
      accessibilityLabel={it.label}
      accessibilityHint={it.hint}
      accessibilityState={{ selected: lit[it.key] }}
      onPress={() => {
        cue('tap');
        act[it.key]();
      }}
      style={styles.item}
    >
      {lit[it.key] ? <View style={styles.itemGlow} /> : null}
      <Icon name={it.icon} size={22} tint={lit[it.key] ? GOLD.light : INK.secondary} />
      <Text style={[styles.itemLabel, { color: lit[it.key] ? GOLD.ink : INK.secondary }]}>{it.label}</Text>
    </Pressable>
  );
  return (
    <Animated.View pointerEvents="box-none" style={[styles.barWrap, { bottom: insets.bottom + NX.bottomGap }, appear]}>
      <View style={styles.bar}>
        {LEFT.map(item)}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Roxi"
          accessibilityHint="Habla con Roxi"
          onPress={() => {
            cue('roxi');
            emitGuardian('transmit');
            nav.push({ name: 'roxi' });
          }}
          style={[styles.orb, at === 'roxi' && styles.orbLit]}
        >
          {/* The Guardian's second appearance on the home is quieter than the one over the wordmark (owner's review). */}
          <View style={{ opacity: at === 'roxi' ? 1 : ORB_GUARDIAN_DIM }}>
            <Guardian size={NX.orb - ORB_GUARDIAN_INSET} place="orb" />
          </View>
        </Pressable>
        {RIGHT.map(item)}
      </View>
    </Animated.View>
  );
}

type Row = { key: string; label: string; detail?: string; accent?: string; icon?: IconName; go: () => void };

function SheetHost({ kind, onClose }: { kind: Exclude<SheetKind, null>; onClose: () => void }) {
  const nav = useNav();
  const insets = useSafeAreaInsets();
  const { setPrefs } = useConfig();
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [onClose]);
  const to = (route: Route) => () => {
    onClose();
    nav.push(route);
  };
  const district = (id: DistrictId): Row => ({ key: id, label: districtById(id)?.name.es ?? id, detail: districtById(id)?.line.es, accent: districtAccent[id], go: to({ name: 'district', id }) });
  const content: Record<Exclude<SheetKind, null>, { title: string; lead: string; groups: { title?: string; rows: Row[] }[] }> = {
    publish: {
      title: 'Publicar',
      lead: 'Elige dónde. Se abre el formulario de Yavaya; tú revisas y confirmas.',
      groups: [{
        rows: (Object.entries(PUBLISH) as [DistrictId, { label: string; path: string }][]).map(([id, f]) => ({
          key: id, label: f.label, detail: districtById(id)?.name.es, accent: districtAccent[id], go: to({ name: 'web', path: f.path }),
        })),
      }],
    },
    more: {
      title: 'Más',
      lead: 'Tu cuenta, tus avisos y cómo se ve Yavaya.',
      groups: [{
        rows: [
          { key: 'account', label: 'Tu cuenta y ajustes', icon: 'user', go: to({ name: 'settings' }) },
          { key: 'notifications', label: 'Avisos', icon: 'bell', go: to({ name: 'web', path: '/notifications' }) },
          { key: 'map', label: 'Mapa', icon: 'map', go: to({ name: 'map' }) },
          { key: 'help', label: 'Ayuda', icon: 'alert', go: to({ name: 'web', path: '/help' }) },
          { key: 'intro', label: 'Ver la introducción', detail: 'La película de bienvenida, otra vez', icon: 'roxi', go: () => { onClose(); nav.home(); playIntro(INTRO_FULL); } },
          { key: 'classic', label: 'Vista clásica', detail: 'El sitio web de siempre, dentro de la app', icon: 'external', go: () => { onClose(); setPrefs({ look: 'classic' }); } },
        ],
      }],
    },
    menu: {
      title: 'Distritos',
      lead: 'Toda Yavaya, en cuatro grupos.',
      groups: [
        ...DRAWER_GROUPS.map((g) => ({ title: g.title, rows: g.ids.map(district) })),
        { title: 'Espacios', rows: [{ key: 'violeta', label: 'Espacio Violeta', detail: 'Un lugar protegido para mujeres', accent: '#C59BFF', go: to({ name: 'web', path: '/violeta' }) }] },
      ],
    },
  };
  const c = content[kind];
  const side = kind === 'menu';
  return (
    <View style={StyleSheet.absoluteFill}>
      <Animated.View entering={FadeIn.duration(180)} exiting={FadeOut.duration(160)} style={StyleSheet.absoluteFill}>
        <Pressable accessibilityRole="button" accessibilityLabel="Cerrar" onPress={onClose} style={[StyleSheet.absoluteFill, { backgroundColor: GLASS.scrim }]} />
      </Animated.View>
      <Animated.View
        entering={side ? SlideInLeft.duration(320) : SlideInDown.duration(320)}
        exiting={side ? SlideOutLeft.duration(220) : SlideOutDown.duration(220)}
        style={side ? [styles.drawer, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 12 }] : [styles.sheet, { paddingBottom: insets.bottom + NX.bottomBar + NX.bottomGap * 3 }]}
        accessibilityViewIsModal
      >
        <View style={styles.sheetHead}>
          <View style={{ flex: 1 }}>
            <Text accessibilityRole="header" style={styles.sheetTitle}>{c.title}</Text>
            <Text style={styles.sheetLead}>{c.lead}</Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Cerrar" onPress={onClose} style={styles.close} hitSlop={8}>
            <Icon name="close" size={20} tint={INK.secondary} />
          </Pressable>
        </View>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 8 }}>
          {c.groups.map((g, gi) => (
            <View key={g.title ?? gi}>
              {g.title ? <Text style={styles.groupTitle}>{g.title.toUpperCase()}</Text> : null}
              {g.rows.map((r) => (
                <Pressable
                  key={r.key}
                  accessibilityRole="button"
                  accessibilityLabel={r.detail ? `${r.label}. ${r.detail}` : r.label}
                  onPress={() => {
                    cue('tap');
                    r.go();
                  }}
                  style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
                >
                  {r.icon ? <Icon name={r.icon} size={20} tint={GOLD.ink} /> : <View style={[styles.dot, { backgroundColor: r.accent ?? GOLD.mid }]} />}
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowLabel}>{r.label}</Text>
                    {r.detail ? <Text style={styles.rowDetail}>{r.detail}</Text> : null}
                  </View>
                  <Icon name="chevron" size={18} tint={GOLD.ink} />
                </Pressable>
              ))}
            </View>
          ))}
        </ScrollView>
      </Animated.View>
    </View>
  );
}

/** The bar's Guardian: smaller inside its orb and dimmed until Roxi's place is open. */
const ORB_GUARDIAN_INSET = 18;
const ORB_GUARDIAN_DIM = 0.78;

const styles = StyleSheet.create({
  barWrap: { position: 'absolute', left: NX.side - 4, right: NX.side - 4 },
  bar: {
    height: NX.bottomBar, borderRadius: 26, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around',
    // Obsidian glass; gold is kept for what is active (owner's review: gold means importance, AX-D060).
    backgroundColor: GLASS.fillStrong, borderWidth: 1, borderColor: GLASS.edge,
    boxShadow: '0 10px 28px rgba(0,0,0,0.55)',
  },
  item: { minWidth: 52, minHeight: 52, alignItems: 'center', justifyContent: 'center', gap: 2, borderRadius: 16, paddingHorizontal: 4 },
  itemGlow: { position: 'absolute', left: 2, right: 2, top: 4, bottom: 4, borderRadius: 14, borderWidth: 1, borderColor: 'rgba(250,210,110,0.8)', backgroundColor: 'rgba(240,146,12,0.14)', boxShadow: '0 4px 10px rgba(0,0,0,0.4)' },
  itemLabel: { fontFamily: 'Geist_500Medium', fontSize: 12, lineHeight: 14 },
  orb: {
    width: NX.orb, height: NX.orb, marginTop: -22, borderRadius: NX.orb / 2, alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#050403', borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)',
  },
  // Lit by a gold edge, not a bloom (AX-D074).
  orbLit: { borderColor: GOLD.light, borderWidth: 1.5 },
  sheet: {
    position: 'absolute', left: 0, right: 0, bottom: 0, maxHeight: '82%', paddingTop: 18, paddingHorizontal: NX.side,
    borderTopLeftRadius: 28, borderTopRightRadius: 28, backgroundColor: 'rgba(8,7,6,0.97)', borderWidth: 1, borderColor: GLASS.edge, borderTopColor: 'rgba(250,210,110,0.6)',
  },
  drawer: {
    position: 'absolute', left: 0, top: 0, bottom: 0, width: '84%', maxWidth: 380, paddingHorizontal: NX.side,
    borderTopRightRadius: 28, borderBottomRightRadius: 28, backgroundColor: 'rgba(8,7,6,0.97)', borderRightWidth: 1, borderColor: 'rgba(250,210,110,0.5)',
  },
  sheetHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginBottom: 10 },
  sheetTitle: { fontFamily: 'Cinzel_700Bold', fontSize: 22, lineHeight: 28, letterSpacing: 2, color: GOLD.ink },
  sheetLead: { fontFamily: 'Geist_400Regular', fontSize: 14, lineHeight: 20, color: INK.secondary, marginTop: 2 },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22, borderWidth: 1, borderColor: GLASS.edge },
  groupTitle: { fontFamily: 'Geist_500Medium', fontSize: 12, letterSpacing: 1.6, color: GOLD.ink, marginTop: 14, marginBottom: 4 },
  row: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: 'rgba(250,225,114,0.14)' },
  rowPressed: { backgroundColor: 'rgba(240,146,12,0.08)' },
  dot: { width: 10, height: 10, borderRadius: 5 },
  rowLabel: { fontFamily: 'Geist_500Medium', fontSize: 16, lineHeight: 21, color: INK.text },
  rowDetail: { fontFamily: 'Geist_400Regular', fontSize: 13, lineHeight: 18, color: INK.secondary },
});
