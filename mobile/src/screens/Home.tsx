import { useCallback, useState } from 'react';
import { AccessibilityInfo, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { introFrame } from '../nexus/intro';
import { introClock } from '../nexus/introClock';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNav, type Rect } from '../navigation/Navigator';
import { NexusStage } from '../nexus/NexusStage';
import { AtlasControls, Greeting, ModeSwitch, TopBar } from '../nexus/Chrome';
import { LiveLine, Showcase, useHomeData } from '../nexus/Pulse';
import { useShell } from '../nexus/Shell';
import type { Portal } from '../nexus/portals';
import { NX } from '../nexus/theme';

const ROW_GAP = 6;

/**
 * The home (AX-04R, the owner's "Obsidian Gravity" directive): not a page
 * that scrolls but a living room. Roxi stands in the middle; the districts
 * float around her as portals of obsidian glass, moved by the gravity engine;
 * the globe turns in the corner. Nexus, Atlas and Directo are three states of
 * the same room. Everything shown from the platform is real.
 */
export function Home() {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const nav = useNav();
  const { mode, setMode } = useShell();
  const { live, go } = useHomeData();
  const [focus, setFocus] = useState<Portal | null>(null);
  // While the member looks inside a world, the space under it belongs to its open button.
  const [inside, setInside] = useState(false);
  const top = insets.top + NX.stageTop;
  // One bar at the bottom (AX-D072): the mode switch moved under the wordmark, so the stage keeps its floor
  // where it was and the live line sits just above the app's bar.
  const barTop = insets.bottom + NX.bottomGap + NX.bottomBar;
  const aboveBar = barTop + ROW_GAP;
  const switchTop = insets.top + NX.modeSwitchTop;
  const globeX = width - NX.globeRight;
  const globeY = insets.top + NX.globeDown;

  // The district grows out of the portal that was touched (Chapter 17).
  const open = useCallback((p: Portal, origin: Rect | undefined) => {
    if (p.open.kind === 'district') nav.push({ name: 'district', id: p.open.id }, { origin });
    else nav.push({ name: 'web', path: p.open.path }, { origin });
  }, [nav]);
  const focused = useCallback((p: Portal) => {
    setFocus(p);
    AccessibilityInfo.announceForAccessibility(`${p.name}. ${p.line}`);
  }, []);
  const roxi = useCallback(() => nav.push({ name: 'roxi' }), [nav]);
  // The header and everything over the room appear at the end of the intro film (AX-D079).
  const chrome = useAnimatedStyle(() => ({ opacity: introFrame(introClock.value.kind, introClock.value.s, introClock.value.skip).chrome }));

  return (
    <View style={styles.room}>
      <NexusStage mode={mode} top={top} bottom={barTop + NX.stageFoot} width={width} height={height} onOpen={open} onFocus={focused} onRoxi={roxi} onGlobe={() => setMode('atlas')} onInside={setInside} />
      {/* One way to each thing (owner's review, AX-D062): Roxi is tapped herself or opened from the Guardian in
          the bar, so the ROXI button and card are gone; the districts are the ring and Directo, so the menu is gone;
          Atlas is the globe and its tab, so the ATLAS button is gone. */}
      <Animated.View style={[StyleSheet.absoluteFill, chrome]} pointerEvents="box-none">
      <TopBar top={insets.top + ROW_GAP} onBell={() => nav.push({ name: 'web', path: '/notifications' })} onMember={() => nav.push({ name: 'settings' })} />
      <Greeting top={switchTop + NX.modeSwitch + ROW_GAP} visible={mode !== 'atlas'} />
      <AtlasControls
        mode={mode}
        globeX={globeX}
        globeY={globeY}
        bottom={aboveBar}
        goText={go ? `YavayaGo ahora: ${countOf(go.stores.length, 'tienda', 'tiendas')} · ${countOf(go.activeDeliveries, 'entrega activa', 'entregas activas')}` : null}
        onAtlas={() => setMode('atlas')}
        onMap={() => nav.push({ name: 'map' })}
      />
      {mode === 'atlas' || inside ? null : (
        <Showcase
          district={mode === 'nexus' ? focus?.id ?? null : null}
          name={focus?.name}
          bottom={aboveBar}
          onOpen={(path) => nav.push({ name: 'web', path })}
          fallback={<LiveLine items={live} bottom={aboveBar} onDistrict={(id) => nav.push({ name: 'district', id })} />}
        />
      )}
      <ModeSwitch top={switchTop} mode={mode} onMode={setMode} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  room: { flex: 1, backgroundColor: '#000' },
});

/** "1 tienda", "3 tiendas": a count with its word in the right number. */
function countOf(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}
