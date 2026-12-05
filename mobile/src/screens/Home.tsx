import { useCallback, useState } from 'react';
import { AccessibilityInfo, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNav, type Rect } from '../navigation/Navigator';
import { NexusStage } from '../nexus/NexusStage';
import { AtlasControls, Greeting, ModeTabs, TopBar } from '../nexus/Chrome';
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
  const tabsBottom = insets.bottom + NX.bottomGap + NX.bottomBar + NX.tabsGap;
  const aboveTabs = tabsBottom + NX.tabs + ROW_GAP;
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

  return (
    <View style={styles.room}>
      <NexusStage mode={mode} top={top} bottom={tabsBottom + NX.tabs} width={width} height={height} onOpen={open} onFocus={focused} onRoxi={roxi} onGlobe={() => setMode('atlas')} onInside={setInside} />
      {/* One way to each thing (owner's review, AX-D062): Roxi is tapped herself or opened from the Guardian in
          the bar, so the ROXI button and card are gone; the districts are the ring and Directo, so the menu is gone;
          Atlas is the globe and its tab, so the ATLAS button is gone. */}
      <TopBar top={insets.top + ROW_GAP} onBell={() => nav.push({ name: 'web', path: '/notifications' })} onMember={() => nav.push({ name: 'settings' })} />
      <Greeting top={top} visible={mode !== 'atlas'} />
      <AtlasControls
        mode={mode}
        globeX={globeX}
        globeY={globeY}
        bottom={aboveTabs}
        goText={go ? `YavayaGo ahora: ${go.stores.length} tiendas · ${go.activeDeliveries} entregas activas` : null}
        onAtlas={() => setMode('atlas')}
        onMap={() => nav.push({ name: 'map' })}
      />
      {mode === 'atlas' || inside ? null : (
        <Showcase
          district={mode === 'nexus' ? focus?.id ?? null : null}
          name={focus?.name}
          bottom={aboveTabs}
          onOpen={(path) => nav.push({ name: 'web', path })}
          fallback={<LiveLine items={live} bottom={aboveTabs} onDistrict={(id) => nav.push({ name: 'district', id })} />}
        />
      )}
      <ModeTabs bottom={tabsBottom} mode={mode} onMode={setMode} />
    </View>
  );
}

const styles = StyleSheet.create({
  room: { flex: 1, backgroundColor: '#000' },
});
