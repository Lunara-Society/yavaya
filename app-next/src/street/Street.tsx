import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, PanResponder, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { failed } from '../alerts/health';
import { Stage3D } from '../engine/Stage3D';
import { createStreetScene, type Spot, type StreetScene, type Walker } from '../engine/streetScene';
import { useBack } from '../hub/back';
import { press, tap, tick, useStill } from '../hub/feel';
import { Follow } from '../hub/Follow';
import { Icon } from '../hub/icons';
import { Gold, Quiet, styles as kit } from '../hub/kit';
import { ink, smoked, words } from '../hub/material';
import type { ToolProps } from '../hub/registry';
import { useServer } from '../hub/server';
import { useScene } from '../hub/useScene';
import { driver } from '../roxi/driver';
import { readPage, type ShopItem } from '../shop/paging';
import { H } from '../words/hubs';
import { STREET as W } from '../words/shared';
import { hangingOf, type Hanging } from './pictures';
import { sellersOf, streetOf, type Stall } from './streetFacts';

/**
 * "Caminá el mercado": the market as a street, walked with a thumb. Whoever is selling now has a lit
 * stall with their photo in it; a dark one says it is free, and touching it is how somebody takes it.
 */
const TAP_MOVE = 9;
const TAP_MS = 350;
const LOOK_MS = 140;
const MS = 1000;
/** Signs are read from this many pairs of stalls ahead. */
const AHEAD = 3;
const SIGN_SIZE = 5;
const SMALLEST = 0.6;
const LARGEST = 1.05;
const SIGN_HALF = 78;
const MARGIN = 10;
/** A sign slides along the edge while its stall is only this far outside the view, as a share of it. */
const OUTSIDE = 0.3;

/** Where a sign hangs: over its stall, but never cut by the edge of the screen while its stall is still in sight. */
function signSpot(spot: Spot | null | undefined, width: number) {
  if (!spot || spot.x < -OUTSIDE || spot.x > 1 + OUTSIDE) return null;
  const size = Math.max(SMALLEST, Math.min(LARGEST, spot.size * SIGN_SIZE));
  const keep = (SIGN_HALF * size + MARGIN) / width;
  return { x: Math.max(keep, Math.min(1 - keep, spot.x)), y: spot.y, size };
}

export function Street({ onBack, open }: ToolProps) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const still = useStill();
  const { data, message, loading, reload } = useServer<object>('/feed/mercadito');
  const sellers = useMemo(() => sellersOf(readPage(data).items), [data]);
  const street = useMemo(() => streetOf(sellers), [sellers]);
  const photos = useRef(new Map<number, Hanging>());
  const [at, setAt] = useState<number | null>(null);
  const walker = useRef<{ stage: StreetScene; stands: Walker } | null>(null);
  // Told again whenever the street is drawn anew: who has a stall, every photo that had already arrived, and where one was.
  const { scene, make } = useScene(createStreetScene, (stage) => {
    stage.setStalls(street.map(Boolean));
    photos.current.forEach((photo, index) => stage.setPhoto(index, photo, photo.ratio));
    if (walker.current && walker.current.stage !== stage) stage.from(walker.current.stands);
    if (at !== null) stage.visit(at);
    walker.current = { stage, stands: stage.where() };
  }, [street]);
  const put = useCallback((index: number, photo: Hanging | null) => { if (!photo) return; photos.current.set(index, photo); scene.current?.setPhoto(index, photo, photo.ratio); }, [scene]);
  const [row, setRow] = useState(0);
  const [walked, setWalked] = useState(false);

  // The nearest photos first: whoever has just arrived sees the first stalls light up.
  useEffect(() => {
    let alive = true;
    photos.current.clear();
    const hang = async (stall: Stall, index: number) => { const photo = await hangingOf(stall.items[0]!.image!); if (alive) put(index, photo); };
    street.forEach((stall, index) => { if (stall) void hang(stall, index); });
    return () => { alive = false; };
  }, [put, street]);

  useEffect(() => {
    let last = 0;
    const watch = setInterval(() => {
      const stage = scene.current;
      if (stage && stage === walker.current?.stage) walker.current.stands = stage.where();
      const now = stage?.row() ?? 0;
      if (now !== last) { last = now; tick(); setRow(now); }
    }, LOOK_MS);
    return () => clearInterval(watch);
  }, [scene]);

  const visit = useCallback((stall: number | null) => { if (stall !== null) press(); setAt(stall); scene.current?.visit(stall); }, [scene]);
  useBack(at === null ? onBack : () => visit(null));
  const hands = useWalk(scene, width, height, visit, () => { setAt(null); setWalked(true); });
  const chosen = at === null ? null : street[at] ?? null;
  const signs = at === null ? street.map((stall, index) => ({ stall, index })).filter(({ index }) => { const its = Math.floor(index / 2); return its >= row - 1 && its < row + AHEAD; }) : [];

  return (
    <View style={kit.room}>
      <Stage3D make={make} scene={scene} active onFail={(error) => failed(error, 'street')} style={StyleSheet.absoluteFill} fallback={<Plain sellers={sellers} />} />
      <View {...hands} accessible accessibilityLabel={W.scene} style={StyleSheet.absoluteFill} />
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        {signs.map(({ stall, index }) => (
          <Follow key={index} width={width} height={height} active where={() => signSpot(scene.current?.sign(index), width)}>
            <View style={[styles.sign, !stall && styles.freeSign]}><Text numberOfLines={1} style={[styles.signText, !stall && styles.freeText]}>{stall ? stall.seller?.name ?? stall.items[0]!.title : W.free}</Text></View>
          </Follow>
        ))}
        {at !== null && !chosen ? <Waiting key={at} width={width} height={height} still={still} where={() => scene.current?.frameOf(at) ?? null} /> : null}
      </View>
      <View style={[kit.bar, { paddingTop: insets.top + 6 }]} pointerEvents="box-none">
        <Pressable accessibilityRole="button" accessibilityLabel={H.back} onPressIn={tap} onPress={at === null ? onBack : () => visit(null)} hitSlop={8} style={[smoked, kit.back]}><Icon name="back" tint={ink.title} weight={1.9} /></Pressable>
      </View>
      <View style={kit.grow} pointerEvents="none" />
      {at === null ? (
        <View pointerEvents="box-none" style={[styles.low, { paddingBottom: insets.bottom + 18 }]}>
          <View style={[smoked, styles.told]}>
            <Text accessibilityLiveRegion="polite" style={[words.body, styles.center]}>{message ?? (loading && !data ? W.loading : walked ? W.tap : W.hint)}</Text>
            {data ? <Text style={[words.label, styles.center]}>{W.count(sellers.length)}</Text> : null}
            {message ? <Quiet label={H.retry} onPress={reload} /> : null}
            <View style={kit.pair}>
              <View style={kit.grow}><Quiet label={W.near} icon="next" onPress={() => visit(Math.min(street.length - 1, row * 2))} /></View>
              <View style={kit.grow}><Quiet label={W.list} icon="search" onPress={() => driver.show({ kind: 'shop', query: '' })} /></View>
            </View>
          </View>
        </View>
      ) : (
        <Before key={at} still={still} bottom={insets.bottom + 16} turn={(step) => visit((at + step + street.length) % street.length)}>
          {chosen ? <Selling stall={chosen} show={async (item) => put(at, await hangingOf(item.image!))} open={open} /> : (
            <>
              <Text accessibilityRole="header" style={words.heading}>{W.freeTitle}</Text>
              <Text style={words.soft}>{W.freeLine}</Text>
              <Gold label={W.take} icon="stall" onPress={() => driver.show({ kind: 'sell', fields: {} })} />
            </>
          )}
        </Before>
      )}
    </View>
  );
}

/** A thumb on the street: it walks, it looks around, and a short touch walks up to a stall. */
function useWalk(scene: React.RefObject<StreetScene | null>, width: number, height: number, visit: (stall: number | null) => void, onWalk: () => void) {
  const now = useRef({ width, height, visit, onWalk });
  now.current = { width, height, visit, onWalk };
  return useMemo(() => {
    let before = { x: 0, y: 0, at: 0, walked: false };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: () => { before = { x: 0, y: 0, at: Date.now(), walked: false }; },
      onPanResponderMove: (_, g) => {
        if (!before.walked && Math.hypot(g.dx, g.dy) < TAP_MOVE) return;
        if (!before.walked) now.current.onWalk();
        scene.current?.drag((g.dx - before.x) / now.current.width, (g.dy - before.y) / now.current.height);
        before = { ...before, x: g.dx, y: g.dy, walked: true };
      },
      onPanResponderRelease: (event, g) => {
        if (before.walked) return scene.current?.release((g.vx * MS) / now.current.width, (g.vy * MS) / now.current.height);
        if (Date.now() - before.at > TAP_MS) return undefined;
        const { locationX, locationY } = event.nativeEvent;
        const stall = scene.current?.hit(locationX / now.current.width, locationY / now.current.height) ?? null;
        return stall === null ? undefined : now.current.visit(stall);
      },
      onPanResponderTerminate: () => scene.current?.release(0, 0),
    }).panHandlers;
  }, [scene]);
}

/** The empty frame of a stall that has just lit up for its visitor. */
function Waiting({ width, height, still, where }: { width: number; height: number; still: boolean; where: () => Spot | null }) {
  const show = useRef(new Animated.Value(still ? 1 : 0)).current;
  // After the walk and the shutter: the words come when there is a frame to read them in.
  useEffect(() => { Animated.timing(show, { toValue: 1, duration: still ? 0 : 700, delay: still ? 0 : 1100, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(); }, [show, still]);
  return (
    <Follow width={width} height={height} active where={() => { const spot = where(); return spot && { x: spot.x, y: spot.y }; }}>
      <Animated.Text style={[styles.yours, { opacity: show }]}>{W.yourPhoto}</Animated.Text>
    </Follow>
  );
}

/** What is told about the stall one stands before, with the way to the ones beside it. */
function Before({ still, bottom, turn, children }: { still: boolean; bottom: number; turn: (step: number) => void; children: React.ReactNode }) {
  const rise = useRef(new Animated.Value(still ? 1 : 0)).current;
  useEffect(() => { Animated.timing(rise, { toValue: 1, duration: still ? 0 : 420, delay: still ? 0 : 160, easing: Easing.bezier(0.16, 1, 0.3, 1), useNativeDriver: true }).start(); }, [rise, still]);
  return (
    <Animated.View style={[smoked, styles.panel, { paddingBottom: bottom, opacity: rise, transform: [{ translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [60, 0] }) }] }]}>
      {children}
      <View style={kit.pair}>
        <View style={kit.grow}><Quiet label={W.before} icon="back" onPress={() => turn(-1)} /></View>
        <View style={kit.grow}><Quiet label={W.next} icon="next" onPress={() => turn(1)} /></View>
      </View>
    </Animated.View>
  );
}

function Selling({ stall, show, open }: { stall: Stall; show: (item: ShopItem) => Promise<void>; open: ToolProps['open'] }) {
  const [item, setItem] = useState(stall.items[0]!);
  return (
    <>
      {stall.seller ? <Text style={words.label}>{stall.seller.name}{item.place ? ` · ${item.place}` : ''}</Text> : null}
      <Text accessibilityRole="header" numberOfLines={2} style={words.heading}>{item.title}</Text>
      <Text style={styles.price}>{item.detail}</Text>
      {stall.items.length > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
          {stall.items.map((other) => (
            <Pressable key={other.id} accessibilityRole="button" accessibilityState={{ selected: other.id === item.id }} accessibilityLabel={`${other.title}. ${other.detail}`} onPress={() => { tap(); setItem(other); void show(other); }} style={[styles.pick, other.id === item.id && styles.picked]}>
              <Image source={{ uri: other.image! }} style={styles.photo} accessibilityIgnoresInvertColors />
            </Pressable>
          ))}
        </ScrollView>
      ) : null}
      <Gold label={W.see} icon="tag" onPress={() => driver.show({ kind: 'listing', id: item.id })} />
      {stall.seller ? <Quiet label={W.stall} icon="stall" onPress={() => open('stall', stall.seller!.yayId)} /> : null}
    </>
  );
}

/** For a phone that cannot draw the street: the same sellers, one under another. */
const Plain = ({ sellers }: { sellers: Stall[] }) => (
  <ScrollView contentContainerStyle={styles.plain}>
    {sellers.map((stall) => <Pressable key={stall.key} accessibilityRole="button" onPress={() => driver.show({ kind: 'listing', id: stall.items[0]!.id })} style={styles.line}><Image source={{ uri: stall.items[0]!.image! }} style={styles.thumb} accessibilityIgnoresInvertColors /><View style={kit.grow}><Text style={words.body}>{stall.items[0]!.title}</Text><Text style={words.label}>{stall.items[0]!.detail}</Text></View></Pressable>)}
  </ScrollView>
);

const PICK = 62;
const styles = StyleSheet.create({
  low: { paddingHorizontal: 18, gap: 10 },
  told: { padding: 14, gap: 6 },
  center: { textAlign: 'center' },
  yours: { position: 'absolute', left: -110, width: 220, top: -16, textAlign: 'center', fontFamily: 'serif', fontSize: 24, lineHeight: 32, color: '#F1D9A8' },
  sign: { position: 'absolute', left: -SIGN_HALF, width: SIGN_HALF * 2, top: -18, height: 36, borderRadius: 9, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10, backgroundColor: '#17100A', backgroundImage: 'linear-gradient(176deg, #3A2817 0%, #20150C 55%, #150D07 100%)', boxShadow: 'inset 0 1px 0 rgba(255,226,176,0.45), inset 0 0 0 1px rgba(214,172,103,0.55), 0 5px 9px rgba(0,0,0,0.6)' },
  freeSign: { backgroundColor: '#12151B', backgroundImage: 'linear-gradient(176deg, #262B35 0%, #14181F 60%, #0E1116 100%)', boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.18), inset 0 0 0 1px rgba(226,231,242,0.22), 0 5px 9px rgba(0,0,0,0.6)' },
  signText: { fontFamily: 'serif', fontSize: 16.5, color: '#F4DDAF' },
  freeText: { color: 'rgba(226,231,242,0.86)' },
  panel: { padding: 20, gap: 12, borderTopLeftRadius: 28, borderTopRightRadius: 28, borderBottomLeftRadius: 0, borderBottomRightRadius: 0 },
  price: { fontSize: 26, lineHeight: 32, color: ink.gold, fontVariant: ['tabular-nums'] },
  row: { gap: 8 },
  pick: { width: PICK, height: PICK, borderRadius: 14, padding: 2.5 },
  picked: { backgroundColor: ink.gold },
  photo: { flex: 1, borderRadius: 11.5, backgroundColor: '#11151D' },
  plain: { paddingTop: 120, paddingHorizontal: 18, paddingBottom: 220, gap: 14 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  thumb: { width: 72, height: 72, borderRadius: 14, backgroundColor: '#11151D' },
});
