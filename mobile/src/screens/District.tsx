import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Icon } from '../design/icons';
import type { DistrictId } from '../design/tokens';
import { useQuality } from '../performance/Quality';
import { SECTIONS, topicLine } from '../aether/data';
import { SCENE_ART } from '../nexus/art';
import { GOLD } from '../nexus/theme';
import { Screen } from './Screen';
import { Button, Field } from '../design/controls';
import { T } from '../design/Text';
import { radius, space } from '../design/tokens';
import { usePalette } from '../design/palette';
import { districtById, type District as DistrictInfo } from '../districts/registry';
import { HoloPanel } from '../render/HoloPanel';
import { GlassSheen } from '../render/GlassSheen';
import { civilizationById } from '../civilizations/registry';
import { useToday } from '../civilizations/useArrangement';
import { useNav } from '../navigation/Navigator';
import { ago, fetchFeed, hasFeed, type FeedItem } from '../business/feed';
import { PUBLISH } from '../business/publish';
import { useAuth } from '../business/auth';
import type { SharedValue } from 'react-native-reanimated';
import { Appear, ArrivalLayers, ArrivalRoxi, useArrival, useCameraStyle } from '../districts/Arrival';

/**
 * A district, native: its object, its actions, and its newest items exactly as
 * its website page lists them (business/feed.ts). Opening an item, publishing
 * or writing to someone opens the real page inside the app, signed in.
 * Districts the server does not list natively yet open their full screen.
 */
const PHOTO_DISTRICTS = new Set(['mercadito', 'animals']);
/** The scene: its share of the screen, a slow push-in, and room for the bar. */
const HERO_SHARE = 0.62;
const KEN_BURNS_MS = 18000;
const KEN_BURNS_ZOOM = 0.08;
const KEN_BURNS_RISE = 10;
const BOTTOM_ROOM = 120;
const TILE_GAP = space[3];
const PHOTO_RATIO = 1;
const LINE_GAP = 2;

export function District({ id, tilt }: { id: string; tilt: SharedValue<{ x: number; y: number }> }) {
  const nav = useNav();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const heroH = height * HERO_SHARE;
  const { reducedMotion } = useQuality();
  const d = districtById(id);
  const drift = useSharedValue(0);
  useEffect(() => {
    if (!reducedMotion) drift.value = withRepeat(withTiming(1, { duration: KEN_BURNS_MS, easing: Easing.inOut(Easing.sin) }), -1, true);
  }, [drift, reducedMotion]);
  const kenBurns = useAnimatedStyle(() => ({ transform: [{ scale: 1 + drift.value * KEN_BURNS_ZOOM }, { translateY: -drift.value * KEN_BURNS_RISE }] }));
  const arrival = useArrival(id);
  // The cards' glass catches the room's light as they scroll past it (AX-D073).
  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    scrollY.value = e.contentOffset.y;
  });
  const sheen: Sheen = { scrollY, screenH: height, still: reducedMotion };
  const camera = useCameraStyle(arrival.arrive);
  if (!d) return <Screen title="Distrito"><T>No encontrado.</T></Screen>;
  const publish = PUBLISH[d.id];
  const art = SCENE_ART[d.id];
  const sections = SECTIONS[d.id as DistrictId] ?? [];
  // Places that live inside this civilization (YavayaGo inside Movilidad) come first, one tap
  // away: the owner looked for YavayaGo and did not find it further down (10 December 2026).
  const wings = (civilizationById(d.id)?.wings ?? []).map((w) => districtById(w)).filter((w): w is DistrictInfo => Boolean(w));
  return (
    <Animated.ScrollView onScroll={onScroll} scrollEventThrottle={SCROLL_EVENT_MS} style={{ flex: 1, backgroundColor: '#000' }} contentContainerStyle={{ paddingBottom: insets.bottom + BOTTOM_ROOM }} showsVerticalScrollIndicator={false}>
      <View style={{ height: heroH, overflow: 'hidden' }}>
        <Animated.View style={[StyleSheet.absoluteFill, camera]}>
          {art ? <Animated.Image source={art} style={[{ position: 'absolute', left: 0, top: 0, width, height: heroH }, kenBurns]} resizeMode="cover" accessibilityIgnoresInvertColors /> : null}
        </Animated.View>
        <ArrivalLayers art={art} width={width} height={heroH} accent={d.accent} arrival={arrival} />
        <Svg width={width} height={heroH} style={StyleSheet.absoluteFill} pointerEvents="none">
          <Defs>
            <LinearGradient id="shade" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#000" stopOpacity={0.55} />
              <Stop offset="0.35" stopColor="#000" stopOpacity={0} />
              <Stop offset="0.7" stopColor="#000" stopOpacity={0.55} />
              <Stop offset="1" stopColor="#000" stopOpacity={1} />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#shade)" />
        </Svg>
        <Pressable accessibilityRole="button" accessibilityLabel="Volver" onPress={() => nav.back()} style={[styles.back, { top: insets.top + space[2] }]}>
          <Icon name="back" size={22} tint="#FFFFFF" />
        </Pressable>
        <ArrivalRoxi width={width} heroH={heroH} top={insets.top + space[2]} arrive={arrival.arrive} onPress={() => nav.push({ name: 'roxi' })} label={`Preguntar a Roxi sobre ${d.name.es}`} />
        <View style={styles.heroText}>
          <Appear arrive={arrival.arrive} at={0.38}><Text style={[styles.overline, { color: d.accent }]}>DISTRITO</Text></Appear>
          <Appear arrive={arrival.arrive} at={0.46}><Text accessibilityRole="header" style={styles.title}>{d.name.es}</Text></Appear>
          <Appear arrive={arrival.arrive} at={0.54}><Text style={styles.topics}>{topicLine(d.id as DistrictId)}</Text></Appear>
          <Appear arrive={arrival.arrive} at={0.62}>
            <View style={styles.actions}>
              {publish ? <Button label={publish.label} accent={d.accent} onPress={() => nav.push({ name: 'web', path: publish.path })} /> : null}
              <Button label={`Abrir ${d.name.es} completo`} kind="secondary" onPress={() => nav.push({ name: 'web', path: d.webPath })} />
            </View>
          </Appear>
        </View>
      </View>
      <View style={{ paddingHorizontal: space[4], gap: space[4] }}>
        {wings.map((w) => (
          <Appear key={w.id} arrive={arrival.arrive} at={0.66}>
            <Pressable accessibilityRole="button" accessibilityLabel={`Abrir ${w.name.es}: ${w.line.es}`} onPress={() => nav.push({ name: 'district', id: w.id })} style={({ pressed }) => [styles.sections, styles.wing, { borderTopColor: w.accent }, pressed && { backgroundColor: 'rgba(20,16,12,0.92)' }]}>
              <View style={[styles.dot, styles.wingRule, { backgroundColor: w.accent }]} />
              <View style={{ flex: 1 }}>
                <Text style={styles.wingTitle}>{w.name.es}</Text>
                <Text style={styles.wingLine}>{w.line.es}</Text>
              </View>
              <Icon name="chevron" size={20} tint={GOLD.ink} />
            </Pressable>
          </Appear>
        ))}
        {sections.length ? (
          <Appear arrive={arrival.arrive} at={0.7}>
          <View style={styles.sections}>
            <Text style={styles.sectionHead}>EXPLORAR</Text>
            {sections.map((sec) => (
              <Pressable key={sec.path} accessibilityRole="button" accessibilityLabel={sec.label} onPress={() => nav.push({ name: 'web', path: sec.path })} style={({ pressed }) => [styles.sectionRow, pressed && { backgroundColor: 'rgba(240,146,12,0.08)' }]}>
                <View style={[styles.dot, { backgroundColor: d.accent }]} />
                <Text style={styles.sectionLabel}>{sec.label}</Text>
                <Icon name="chevron" size={18} tint={GOLD.ink} />
              </Pressable>
            ))}
          </View>
          </Appear>
        ) : null}
        <Appear arrive={arrival.arrive} at={0.76}>
          {hasFeed(d.id) ? <DistrictFeed d={d} tilt={tilt} sheen={sheen} /> : <NotNativeYet d={d} />}
        </Appear>
      </View>
    </Animated.ScrollView>
  );
}

/* eslint-disable ts-patterns/no-magic-numbers -- a style table for the district scene */
const styles = StyleSheet.create({
  back: { position: 'absolute', left: space[3], width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.45)', borderWidth: 1, borderColor: 'rgba(250,210,110,0.5)' },
  heroText: { position: 'absolute', left: space[4], right: space[4], bottom: space[4], gap: 6 },
  overline: { fontFamily: 'Geist_600SemiBold', fontSize: 12, letterSpacing: 2.2 },
  title: { fontFamily: 'Geist_300Light', fontSize: 46, lineHeight: 52, letterSpacing: -1, color: '#FFFFFF', textShadowColor: 'rgba(0,0,0,0.65)', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 14 },
  topics: { fontFamily: 'Geist_400Regular', fontSize: 15, lineHeight: 21, color: 'rgba(243,241,236,0.85)' },
  actions: { gap: space[2], marginTop: space[2] },
  sections: { borderRadius: 20, paddingHorizontal: space[3], paddingVertical: space[2], backgroundColor: 'rgba(10,9,8,0.86)', borderWidth: 1, borderColor: 'rgba(250,225,114,0.2)', borderTopColor: 'rgba(250,210,110,0.5)' },
  sectionHead: { fontFamily: 'Geist_600SemiBold', fontSize: 12, letterSpacing: 1.6, color: GOLD.ink, marginTop: 6, marginBottom: 2 },
  sectionRow: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: 'rgba(250,225,114,0.14)' },
  // A short accent rule, not a glowing dot (AX-D074).
  dot: { width: 3, height: 16, borderRadius: 2 },
  sectionLabel: { flex: 1, fontFamily: 'Geist_500Medium', fontSize: 16, color: '#F3F1EC' },
  wing: { minHeight: 76, flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: space[3], borderTopWidth: 2 },
  wingRule: { height: 36 },
  wingTitle: { fontFamily: 'Geist_600SemiBold', fontSize: 20, color: '#FFFFFF' },
  wingLine: { fontFamily: 'Geist_400Regular', fontSize: 14, lineHeight: 19, color: 'rgba(243,241,236,0.78)' },
});
/* eslint-enable ts-patterns/no-magic-numbers */

/** What a card needs to catch the room's light: the scroll, the screen's height, and whether motion is reduced. */
type Sheen = { scrollY: SharedValue<number>; screenH: number; still: boolean };
/** The scroll reaches the cards' shine every frame. */
const SCROLL_EVENT_MS = 16;

function DistrictFeed({ d, tilt, sheen }: { d: DistrictInfo; tilt: SharedValue<{ x: number; y: number }>; sheen: Sheen }) {
  const nav = useNav();
  const palette = usePalette();
  const auth = useAuth();
  // Real activity today (Omnis II): from the live feed only; nothing shows when nothing happened.
  const today = useToday(d.id);
  const [items, setItems] = useState<FeedItem[] | null>(null);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [signedOut, setSignedOut] = useState(false);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (nextPage: number, q: string) => {
    if (!hasFeed(d.id)) return;
    setBusy(true);
    setFailed(false);
    try {
      const feed = await fetchFeed(d.id, nextPage, q || undefined);
      setItems((current) => (nextPage === 1 ? feed.items : [...(current ?? []), ...feed.items]));
      setHasMore(feed.hasMore);
      setPage(feed.page);
      setSignedOut(Boolean(feed.signedOut));
    } catch {
      setFailed(true);
      setItems((current) => current ?? []);
    } finally {
      setBusy(false);
    }
  }, [d.id]);

  useEffect(() => {
    void load(1, '');
  }, [load, auth.status]);

  const photos = PHOTO_DISTRICTS.has(d.id);
  return (
    <View style={{ gap: space[3] }}>
      {d.id === 'mercadito' ? (
        <Field placeholder="Buscar en Mercadito" value={query} onChangeText={setQuery} returnKeyType="search" onSubmitEditing={() => void load(1, query.trim())} />
      ) : null}
      {today > 0 && !query ? <T variant="micro" color={d.accent}>● {today} {today === 1 ? 'novedad' : 'novedades'} hoy</T> : null}
      <T variant="micro" tone="tertiary">{query ? `Resultados para “${query}”` : 'Lo más nuevo'}</T>
      {items === null ? <ActivityIndicator color={d.accent} /> : null}
      {failed ? <T variant="caption" color={palette.caution}>No se pudo cargar. Revisa tu conexión y vuelve a intentarlo.</T> : null}
      {signedOut ? <T variant="caption" tone="secondary">Comunidad muestra sus publicaciones a vecinos con cuenta. Entra desde Ajustes para verlas.</T> : null}
      {items && items.length === 0 && !failed && !signedOut ? (
        <HoloPanel depth="structure" style={{ padding: space[4], gap: space[2] }}>
          <T variant="label">Todavía no hay nada aquí.</T>
          <T variant="caption" tone="secondary">Aquí solo aparece lo que de verdad se publica. Puedes ser la primera persona.</T>
        </HoloPanel>
      ) : null}
      {photos ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: TILE_GAP }}>
          {items?.map((item) => <PhotoCard key={item.id} item={item} accent={d.accent} tilt={tilt} sheen={sheen} onOpen={() => nav.push({ name: 'web', path: item.path })} />)}
        </View>
      ) : (
        <View style={{ gap: TILE_GAP }}>
          {items?.map((item) => <TextCard key={item.id} item={item} accent={d.accent} tilt={tilt} sheen={sheen} onOpen={() => nav.push({ name: 'web', path: item.path })} />)}
        </View>
      )}
      {hasMore ? <Button label={busy ? 'Cargando…' : 'Ver más'} kind="secondary" onPress={() => void load(page + 1, query.trim())} disabled={busy} /> : null}
    </View>
  );
}

function PhotoCard({ item, accent, tilt, sheen, onOpen }: { item: FeedItem; accent: string; tilt: SharedValue<{ x: number; y: number }>; sheen: Sheen; onOpen: () => void }) {
  const palette = usePalette();
  return (
    <View style={{ width: '47.5%' }}>
      <HoloPanel lite tilt={tilt} accent={accent} focus={item.featured} onPress={onOpen} accessibilityLabel={`${item.title}. ${item.detail}`} style={{ padding: space[2], gap: space[2] }}>
        {item.image ? (
          <Image source={{ uri: item.image }} style={{ width: '100%', aspectRatio: PHOTO_RATIO, borderRadius: radius.control, backgroundColor: palette.deep }} resizeMode="cover" />
        ) : (
          <View style={{ width: '100%', aspectRatio: PHOTO_RATIO, borderRadius: radius.control, backgroundColor: palette.deep }} />
        )}
        <View style={{ paddingHorizontal: space[1], paddingBottom: space[1], gap: LINE_GAP }}>
          <T variant="label" numberOfLines={1}>{item.title}</T>
          <T variant="data" color={accent} numberOfLines={1}>{item.detail}</T>
          <T variant="caption" tone="tertiary" numberOfLines={1}>{[item.place, ago(item.at)].filter(Boolean).join(' · ')}</T>
        </View>
        <GlassSheen {...sheen} tint={accent} radius={radius.panel} />
      </HoloPanel>
    </View>
  );
}

function TextCard({ item, accent, tilt, sheen, onOpen }: { item: FeedItem; accent: string; tilt: SharedValue<{ x: number; y: number }>; sheen: Sheen; onOpen: () => void }) {
  return (
    <HoloPanel lite tilt={tilt} accent={accent} onPress={onOpen} accessibilityLabel={item.title} style={{ padding: space[4], gap: space[1] }}>
      <T variant="label" numberOfLines={2}>{item.title}</T>
      {item.detail ? <T variant="caption" color={accent} numberOfLines={2}>{item.detail}</T> : null}
      <T variant="caption" tone="tertiary" numberOfLines={1}>{[item.place, ago(item.at)].filter(Boolean).join(' · ')}</T>
      <GlassSheen {...sheen} tint={accent} radius={radius.panel} />
    </HoloPanel>
  );
}

function NotNativeYet({ d }: { d: DistrictInfo }) {
  return (
    <HoloPanel depth="structure" style={{ padding: space[4], gap: space[2] }}>
      <T variant="micro" tone="tertiary">{d.name.es} hoy</T>
      <T variant="caption" tone="secondary">
        {d.name.es} funciona completo en su pantalla dentro de la app, con tu misma cuenta. Su lista nativa llega en una próxima versión.
      </T>
    </HoloPanel>
  );
}
