/* eslint-disable ts-patterns/no-magic-numbers -- a staging table: entrance beats, depth offsets and card proportions, named where they are used */
import { useEffect, useMemo } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, { Easing, interpolate, useAnimatedStyle, useSharedValue, withDelay, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useQuality } from '../performance/Quality';
import { useTilt } from '../render/useTilt';
import { GOLD } from '../nexus/theme';
import { planFor, presentationOf, type Listing, type ListingKind, type Plan } from './schema';

/**
 * The presentation engine (directive, chapter 19). Roxi hands it real
 * listings in the one shape (listing/schema.ts) and it stages them: it brings
 * them forward one after another, points at the one that matters, lifts the
 * price, and turns each listing's own photo into a dimensional view (a far
 * plane of its light, the photo itself, and a sweep of light across its
 * glass), moved by the phone's tilt. It never draws something the listing
 * does not have: no photo means a text card, a text price is shown but never
 * ranked, and a 3D model appears only when the listing carries one (with the
 * words "generated" when a machine made it).
 *
 * The same code presents a motorcycle, a room for rent, a job or a church:
 * nothing here knows what a listing is about.
 */

const KIND_LABEL: Record<ListingKind, string> = {
  product: 'Artículo', property: 'Vivienda', job: 'Trabajo', service: 'Servicio', business: 'Negocio', transport: 'Transporte',
  community: 'Comunidad', education: 'Aprender', animal: 'Animal', place: 'Lugar', other: 'Publicación',
};

const ENTER_MS = 420;
const STAGGER_MS = 110;
const CARD_SHARE = 0.72;
const PHOTO_RATIO = 0.78;
/** How far each plane moves with the phone's tilt: the far plane least, the frame most. */
const DEPTH = { far: 6, photo: 12, frame: 18 } as const;

export function ListingStage({ listings, accent, onOpen }: { listings: Listing[]; accent: string; onOpen: (l: Listing) => void }) {
  const { width } = useWindowDimensions();
  const { reducedMotion } = useQuality();
  const tilt = useTilt(!reducedMotion);
  const plan = useMemo(() => planFor(listings), [listings]);
  if (plan.act === 'empty') return null;
  const shown = shownOf(plan);
  const cheapest = plan.act === 'compare' ? plan.ranked[0].key : null;
  const cardW = plan.act === 'present' ? width - 32 : width * CARD_SHARE;
  return (
    <View style={{ gap: 8 }}>
      <Text style={styles.roxiLine} accessibilityRole="text">{lineFor(plan.act, shown.length)}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingVertical: 6 }}>
        {shown.map((l, i) => (
          <StagedCard key={l.key} listing={l} index={i} width={cardW} accent={accent} tilt={tilt} still={reducedMotion} focus={i === 0} cheapest={l.key === cheapest} onOpen={() => onOpen(l)} />
        ))}
      </ScrollView>
    </View>
  );
}

/** The listings a plan puts on the stage, in its order. */
function shownOf(plan: Exclude<Plan, { act: 'empty' }>): Listing[] {
  if (plan.act === 'compare') return plan.ranked;
  if (plan.act === 'present') return [plan.focus];
  return plan.listings;
}

/** What Roxi says as she lays the results out; it only states what the plan did. */
function lineFor(act: 'present' | 'line-up' | 'compare', n: number): string {
  if (act === 'present') return 'Encontré esto.';
  if (act === 'compare') return `Comparé ${n} precios. El más bajo va primero.`;
  return `Encontré ${n}. Desliza para verlos.`;
}

function StagedCard({ listing, index, width, accent, tilt, still, focus, cheapest, onOpen }: {
  listing: Listing; index: number; width: number; accent: string; tilt: SharedValue<{ x: number; y: number }>; still: boolean; focus: boolean; cheapest: boolean; onOpen: () => void;
}) {
  const arrive = useSharedValue(still ? 1 : 0);
  const sweep = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    if (still) return;
    arrive.value = withDelay(index * STAGGER_MS, withTiming(1, { duration: ENTER_MS, easing: Easing.out(Easing.cubic) }));
    sweep.value = withDelay(index * STAGGER_MS + ENTER_MS, withTiming(1, { duration: 900, easing: Easing.inOut(Easing.quad) }));
  }, [arrive, sweep, index, still]);
  // Brought forward: from small and low in the room to the front, turning to face the member.
  const body = useAnimatedStyle(() => ({
    opacity: arrive.value,
    transform: [
      { perspective: 900 },
      { translateY: interpolate(arrive.value, [0, 1], [34, 0]) },
      { scale: interpolate(arrive.value, [0, 1], [0.84, focus ? 1 : 0.97]) },
      { rotateY: `${interpolate(arrive.value, [0, 1], [-14, 0]) + tilt.value.x * 4}deg` },
    ],
  }));
  const p = presentationOf(listing);
  const photoH = width * PHOTO_RATIO;
  const facts = [KIND_LABEL[listing.kind], listing.location].filter(Boolean).join(' · ');
  return (
    <Animated.View style={[{ width }, body]}>
      <Pressable accessibilityRole="button" accessibilityLabel={[listing.title, listing.price?.text, listing.location].filter(Boolean).join('. ')} onPress={onOpen} style={[styles.card, focus && { borderColor: accent }]}>
        {p.mode === 'depth' ? <DepthPhoto uri={p.photos[0].uri} width={width - 2} height={photoH} tilt={tilt} sweep={sweep} accent={accent} count={p.photos.length} /> : null}
        {p.mode === 'model' && p.disclosure ? <Text style={styles.disclosure}>{p.disclosure}</Text> : null}
        <View style={styles.text}>
          {focus ? <Text style={[styles.pointer, { color: accent }]}>◆ ROXI TE MUESTRA</Text> : null}
          <Text style={styles.title} numberOfLines={2}>{listing.title}</Text>
          {listing.price ? <Price text={listing.price.text} accent={accent} arrive={arrive} cheapest={cheapest} /> : null}
          {facts ? <Text style={styles.facts} numberOfLines={1}>{facts}</Text> : null}
          {!listing.price && listing.summary ? <Text style={styles.summary} numberOfLines={2}>{listing.summary}</Text> : null}
        </View>
      </Pressable>
    </Animated.View>
  );
}

/** The price, lifted: it rises a beat after the card and glows once; the cheapest of a comparison says so. */
function Price({ text, accent, arrive, cheapest }: { text: string; accent: string; arrive: SharedValue<number>; cheapest: boolean }) {
  const lift = useAnimatedStyle(() => ({
    opacity: interpolate(arrive.value, [0.5, 1], [0, 1], 'clamp'),
    transform: [{ translateY: interpolate(arrive.value, [0.5, 1], [8, 0], 'clamp') }],
  }));
  return (
    <Animated.View style={[styles.priceRow, lift]}>
      <Text style={[styles.price, { color: accent }]}>{text}</Text>
      {cheapest ? <Text style={[styles.badge, { borderColor: accent, color: accent }]}>PRECIO MÁS BAJO</Text> : null}
    </Animated.View>
  );
}

/**
 * A dimensional view built only from the listing's own photo: a far plane (the
 * photo blurred and widened, its light), the photo, and a framed glass with a
 * sweep of light; each plane moves with the tilt by its own depth. It is the
 * real photo, labelled as such.
 */
function DepthPhoto({ uri, width, height, tilt, sweep, accent, count }: {
  uri: string; width: number; height: number; tilt: SharedValue<{ x: number; y: number }>; sweep: SharedValue<number>; accent: string; count: number;
}) {
  const far = useAnimatedStyle(() => ({ transform: [{ translateX: -tilt.value.x * DEPTH.far }, { translateY: -tilt.value.y * DEPTH.far }, { scale: 1.18 }] }));
  const photo = useAnimatedStyle(() => ({ transform: [{ translateX: tilt.value.x * DEPTH.photo }, { translateY: tilt.value.y * DEPTH.photo }, { scale: 1.06 }] }));
  const frame = useAnimatedStyle(() => ({ transform: [{ translateX: tilt.value.x * DEPTH.frame }, { translateY: tilt.value.y * DEPTH.frame }] }));
  const light = useAnimatedStyle(() => ({
    opacity: interpolate(sweep.value, [0, 0.15, 0.85, 1], [0, 0.9, 0.9, 0]),
    transform: [{ translateX: interpolate(sweep.value, [0, 1], [-width, width]) }, { rotate: '18deg' }],
  }));
  return (
    <View style={{ width, height, overflow: 'hidden', borderTopLeftRadius: 17, borderTopRightRadius: 17, backgroundColor: '#050403' }}>
      <Animated.Image source={{ uri }} blurRadius={18} style={[StyleSheet.absoluteFill, { opacity: 0.55 }, far]} resizeMode="cover" />
      <Animated.View style={[StyleSheet.absoluteFill, { margin: 14 }, photo]}>
        <Image source={{ uri }} style={{ flex: 1, borderRadius: 10 }} resizeMode="cover" accessibilityIgnoresInvertColors />
      </Animated.View>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { margin: 10, borderRadius: 12, borderWidth: 1, borderColor: `${accent}AA` }, frame]} />
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: -height * 0.25, width: width * 0.35, height: height * 1.5 }, light]}>
        <Svg width="100%" height="100%">
          <Defs>
            <LinearGradient id="glint" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0} />
              <Stop offset="0.5" stopColor="#FFF4D6" stopOpacity={0.28} />
              <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#glint)" />
        </Svg>
      </Animated.View>
      <Text style={styles.photoTag}>{count > 1 ? `FOTO DEL ANUNCIO · 1/${count}` : 'FOTO DEL ANUNCIO'}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  roxiLine: { fontFamily: 'Geist_500Medium', fontSize: 14, color: GOLD.ink },
  card: { borderRadius: 18, borderWidth: 1, borderColor: 'rgba(250,225,114,0.22)', backgroundColor: 'rgba(10,9,8,0.92)', overflow: 'hidden' },
  text: { padding: 12, gap: 4 },
  pointer: { fontFamily: 'Geist_600SemiBold', fontSize: 10, letterSpacing: 1.6 },
  title: { fontFamily: 'Geist_500Medium', fontSize: 16, lineHeight: 20, color: '#F3F1EC' },
  priceRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  price: { fontFamily: 'Geist_600SemiBold', fontSize: 22, textShadowColor: 'rgba(0,0,0,0.6)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 6 },
  badge: { fontFamily: 'Geist_600SemiBold', fontSize: 10, letterSpacing: 1.2, borderWidth: 1, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  facts: { fontFamily: 'Geist_400Regular', fontSize: 13, color: 'rgba(243,241,236,0.7)' },
  summary: { fontFamily: 'Geist_400Regular', fontSize: 13, lineHeight: 18, color: 'rgba(243,241,236,0.8)' },
  disclosure: { fontFamily: 'Geist_500Medium', fontSize: 12, color: '#F5C26B', padding: 12 },
  photoTag: { position: 'absolute', left: 16, bottom: 14, fontFamily: 'Geist_600SemiBold', fontSize: 9, letterSpacing: 1.4, color: 'rgba(255,255,255,0.85)', textShadowColor: '#000', textShadowRadius: 6, textShadowOffset: { width: 0, height: 0 } },
});
