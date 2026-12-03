import { useEffect, useState } from 'react';
import { BackHandler, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from '../design/icons';
import { T } from '../design/Text';
import { touch } from '../design/tokens';
import { CrystalEmblem } from '../render/CrystalEmblem';
import { districtById } from '../districts/registry';
import { useQuality } from '../performance/Quality';
import { cue } from '../motion/cues';
import { DRAWER_GROUPS } from './data';
import { Wordmark } from './Wordmark';
import { EASE, GLASS, GOLD, INK, TYPE, alpha, glow } from './ui';

const WIDTH_SHARE = 0.86;
const MAX_WIDTH = 380;
const OPEN_MS = 300;
const CLOSE_MS = 220;
const REDUCED_MS = 120;
const SCRIM = 0.66;
const EMBLEM = 38;
const PAD = 20;
const ROW_GAP = 14;
const GROUP_GAP = 22;
const EDGE_GLOW = 0.28;
const WORDMARK = 18;
const CHEVRON = 18;
const EXTRA_ICON = 20;
const CHEVRON_ALPHA = 0.56;
const HEAD_RIGHT = 10;
const PANEL_GLOW = 40;

type Extra = { icon: IconName; label: string; detail: string; onPress: () => void };

/**
 * The side menu from the hamburger: the fifteen districts in their four groups
 * (Lo esencial, Casa y vida diaria, Comunidad, Cuidado y tierra), each with its
 * crystal, then Roxi, Perfil, Ajustes and the classic view. It slides in over a
 * dark scrim; a tap outside, the close button or Android's back closes it.
 */
export function Drawer({ open, onClose, onDistrict, extras }: { open: boolean; onClose: () => void; onDistrict: (id: string) => void; extras: readonly Extra[] }) {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { reducedMotion } = useQuality();
  const panel = Math.min(MAX_WIDTH, width * WIDTH_SHARE);
  const shown = useSharedValue(0);
  const [mounted, setMounted] = useState(open);

  useEffect(() => {
    if (open) setMounted(true);
    const moving = open ? OPEN_MS : CLOSE_MS;
    const duration = reducedMotion ? REDUCED_MS : moving;
    shown.value = withTiming(open ? 1 : 0, { duration, easing: EASE }, (done) => {
      if (done && !open) runOnJS(setMounted)(false);
    });
  }, [open, reducedMotion, shown]);

  useEffect(() => {
    if (!open) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [open, onClose]);

  const scrim = useAnimatedStyle(() => ({ opacity: shown.value * SCRIM }));
  const slide = useAnimatedStyle(() => ({ transform: [{ translateX: (shown.value - 1) * panel }] }));
  if (!mounted) return null;

  const go = (fn: () => void) => {
    cue('tap');
    onClose();
    fn();
  };

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents={open ? 'auto' : 'none'}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#000' }, scrim]}>
        <Pressable style={StyleSheet.absoluteFill} accessibilityRole="button" accessibilityLabel="Cerrar el menú" onPress={onClose} />
      </Animated.View>
      <Animated.View accessibilityViewIsModal style={[styles.panel, { width: panel, paddingTop: insets.top, paddingBottom: insets.bottom }, slide]}>
        <View style={styles.head}>
          <Wordmark size={WORDMARK} />
          <Pressable accessibilityRole="button" accessibilityLabel="Cerrar el menú" onPress={onClose} style={styles.close}>
            <Icon name="close" tint={INK.secondary} />
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={{ padding: PAD, paddingTop: 0, gap: GROUP_GAP }} showsVerticalScrollIndicator={false}>
          {DRAWER_GROUPS.map((group) => (
            <View key={group.title} style={{ gap: ROW_GAP }}>
              <T style={[TYPE.section, { color: GOLD.ink }]} accessibilityRole="header">{group.title.toUpperCase()}</T>
              {group.ids.map((id) => {
                const d = districtById(id);
                if (!d) return null;
                return (
                  <Pressable key={id} accessibilityRole="button" accessibilityLabel={`${d.name.es}. ${d.line.es}`} onPress={() => go(() => onDistrict(id))} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
                    <CrystalEmblem accent={d.accent} glyph={d.glyph} size={EMBLEM} />
                    <View style={{ flex: 1 }}>
                      <T variant="body" color={INK.text}>{d.name.es}</T>
                      <T variant="caption" color={INK.tertiary} numberOfLines={1}>{d.line.es}</T>
                    </View>
                    <Icon name="chevron" size={CHEVRON} tint={alpha(d.accent, CHEVRON_ALPHA)} />
                  </Pressable>
                );
              })}
            </View>
          ))}
          <View style={[styles.rule]} />
          <View style={{ gap: ROW_GAP }}>
            {extras.map((x) => (
              <Pressable key={x.label} accessibilityRole="button" accessibilityLabel={`${x.label}. ${x.detail}`} onPress={() => go(x.onPress)} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
                <View style={styles.extraIcon}>
                  <Icon name={x.icon} size={EXTRA_ICON} tint={GOLD.light} />
                </View>
                <View style={{ flex: 1 }}>
                  <T variant="body" color={INK.text}>{x.label}</T>
                  <T variant="caption" color={INK.tertiary} numberOfLines={1}>{x.detail}</T>
                </View>
              </Pressable>
            ))}
          </View>
        </ScrollView>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    backgroundColor: GLASS.fillStrong,
    borderRightWidth: 1,
    borderRightColor: GLASS.edge,
    boxShadow: glow(GOLD.mid, EDGE_GLOW, PANEL_GLOW),
  },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: PAD, paddingRight: HEAD_RIGHT, minHeight: touch.minTarget + PAD },
  close: { width: touch.minTarget, height: touch.minTarget, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: ROW_GAP, minHeight: touch.minTarget, borderRadius: ROW_GAP },
  pressed: { backgroundColor: GOLD.soft },
  rule: { height: 1, backgroundColor: GLASS.edge },
  extraIcon: { width: EMBLEM, height: EMBLEM, borderRadius: EMBLEM, borderWidth: 1, borderColor: GLASS.edge, alignItems: 'center', justifyContent: 'center' },
});
