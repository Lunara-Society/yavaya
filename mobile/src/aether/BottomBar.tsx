import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Icon, type IconName } from '../design/icons';
import { T } from '../design/Text';
import { touch } from '../design/tokens';
import { cue } from '../motion/cues';
import { GLASS, GOLD, INK, SIZE, TYPE, alpha, glow } from './ui';

export type Tab = 'home' | 'search' | 'publish' | 'messages' | 'settings';

const TABS: readonly { tab: Tab; icon: IconName; label: string; hint: string }[] = [
  { tab: 'home', icon: 'home', label: 'Inicio', hint: 'Vuelve al inicio' },
  { tab: 'search', icon: 'search', label: 'Buscar', hint: 'Busca distritos, anuncios y lugares' },
  { tab: 'publish', icon: 'plus', label: 'Publicar', hint: 'Elige dónde publicar' },
  { tab: 'messages', icon: 'chat', label: 'Mensajes', hint: 'Roxi y tus avisos' },
  { tab: 'settings', icon: 'user', label: 'Perfil', hint: 'Tu cuenta y ajustes' },
];

const ICON = 23;
const ORB_ICON = 26;
const HALO_W = 52;
const HALO_H = 34;
const ORB_GLOW = 0.7;
const ORB_RADIUS = 18;
const ORB_LIFT = -14;
const BAR_GLOW = 0.18;
const BAR_GLOW_RADIUS = 30;
const LABEL_GAP = 2;
const PLUS_STROKE = 2.2;

/**
 * The floating glass bar of the references (C42): Inicio, Buscar, the raised
 * gold + to publish, Mensajes and Perfil. The current one is lit gold with a
 * halo of light; the rest stay quiet silver. Every item is a 48 dp target with
 * its name for screen readers.
 */
export function BottomBar({ active, onSelect }: { active: Tab | null; onSelect: (tab: Tab) => void }) {
  const insets = useSafeAreaInsets();
  return (
    <View pointerEvents="box-none" style={[styles.root, { bottom: insets.bottom + SIZE.bottomGap }]}>
      <View style={styles.bar}>
        {TABS.map(({ tab, icon, label, hint }) => {
          const on = active === tab;
          if (tab === 'publish') {
            return (
              <Pressable key={tab} accessibilityRole="button" accessibilityLabel={label} accessibilityHint={hint} accessibilityState={{ selected: on }} onPress={() => { cue('tap'); onSelect(tab); }} style={styles.item}>
                <View style={[styles.orb, on && { boxShadow: glow(GOLD.light, ORB_GLOW, ORB_RADIUS) }]}>
                  <Svg width={SIZE.publishOrb} height={SIZE.publishOrb} style={StyleSheet.absoluteFill}>
                    <Defs>
                      <LinearGradient id="orb-gold" x1="0" y1="0" x2="0" y2="1">
                        <Stop offset="0" stopColor={GOLD.light} />
                        <Stop offset="0.55" stopColor={GOLD.mid} />
                        <Stop offset="1" stopColor={GOLD.deep} />
                      </LinearGradient>
                    </Defs>
                    <Rect x="0" y="0" width={SIZE.publishOrb} height={SIZE.publishOrb} rx={SIZE.publishOrb} fill="url(#orb-gold)" />
                  </Svg>
                  <Icon name="plus" size={ORB_ICON} tint="#140A02" strokeWidth={PLUS_STROKE} />
                </View>
              </Pressable>
            );
          }
          return (
            <Pressable key={tab} accessibilityRole="button" accessibilityLabel={label} accessibilityHint={hint} accessibilityState={{ selected: on }} onPress={() => { cue('tap'); onSelect(tab); }} style={styles.item}>
              <View style={[styles.halo, on && styles.haloOn]}>
                <Icon name={icon} size={ICON} tint={on ? GOLD.light : INK.secondary} />
              </View>
              <T variant="caption" color={on ? GOLD.ink : INK.tertiary} style={styles.label} numberOfLines={1}>{label}</T>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { position: 'absolute', left: SIZE.barSide, right: SIZE.barSide },
  bar: {
    height: SIZE.bottomBar,
    borderRadius: SIZE.bottomBar,
    borderWidth: 1,
    borderColor: GLASS.edge,
    backgroundColor: GLASS.fillStrong,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    boxShadow: `0 10px 30px rgba(0,0,0,0.6), 0 0 ${BAR_GLOW_RADIUS}px ${alpha(GOLD.mid, BAR_GLOW)}`,
  },
  item: { minWidth: touch.minTarget, minHeight: touch.minTarget, alignItems: 'center', justifyContent: 'center', gap: LABEL_GAP },
  halo: { width: HALO_W, height: HALO_H, borderRadius: HALO_H, alignItems: 'center', justifyContent: 'center' },
  haloOn: { backgroundColor: GOLD.soft, boxShadow: glow(GOLD.mid, ORB_GLOW, ORB_RADIUS) },
  label: TYPE.barLabel,
  orb: { width: SIZE.publishOrb, height: SIZE.publishOrb, borderRadius: SIZE.publishOrb, alignItems: 'center', justifyContent: 'center', marginTop: ORB_LIFT, boxShadow: glow(GOLD.mid, ORB_GLOW, ORB_RADIUS), overflow: 'hidden' },
});
