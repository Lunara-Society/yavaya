/* eslint-disable ts-patterns/no-magic-numbers -- a style and timing table: the live line's beat and the showcase's measures, each named once below */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { fetchGoMap, fetchLive, type GoLiveMap, type LiveItem } from '../business/public';
import { fetchFeed, hasFeed, type FeedItem } from '../business/feed';
import { PUBLISH } from '../business/publish';
import { cue } from '../motion/cues';
import { GLASS, GOLD, INK, LABEL_SHADOW, NX } from './theme';
import { Assemble, Dissolve } from '../render/materialize';

const LINE_MS = 4200;
const SHOWCASE_ITEMS = 6;
/** A district's newest posts are asked for again after this long, so new ones appear (ms). */
const SHOWCASE_FRESH_MS = 120000;
const TILE = 132;

/** What the old home showed from the platform, kept: live activity, YavayaGo, and what is new in a district. All real; empty says empty. */
export function useHomeData() {
  const [live, setLive] = useState<LiveItem[] | null>(null);
  const [go, setGo] = useState<GoLiveMap | null>(null);
  useEffect(() => {
    let on = true;
    const load = async () => {
      const [l, g] = await Promise.allSettled([fetchLive(), fetchGoMap()]);
      if (!on) return;
      setLive(l.status === 'fulfilled' ? l.value : []);
      setGo(g.status === 'fulfilled' ? g.value : null);
    };
    void load();
    return () => {
      on = false;
    };
  }, []);
  return { live, go };
}

/** "Ahora en Yavaya": one real line at a time, turning slowly. Says so when nothing is happening. */
export function LiveLine({ items, bottom, onDistrict }: { items: LiveItem[] | null; bottom: number; onDistrict: (id: string) => void }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (!items || items.length < 2) return;
    const id = setInterval(() => setI((n) => (n + 1) % items.length), LINE_MS);
    return () => clearInterval(id);
  }, [items]);
  const item = items && items.length ? items[i % items.length] : null;
  // Shown only when something real is happening: no loading line, no "nothing happened" line (owner's review, AX-D060).
  if (!item) return null;
  const text = item.text;
  return (
    <Pressable
      accessibilityRole={item?.district ? 'button' : 'text'}
      accessibilityLabel={`Ahora en Yavaya. ${text}`}
      disabled={!item?.district}
      onPress={() => item?.district && onDistrict(item.district)}
      style={[styles.live, { bottom }]}
    >
      <View style={styles.liveDot} />
      <Text style={styles.liveTag}>AHORA</Text>
      <Animated.Text key={item?.id ?? text} entering={FadeIn.duration(500)} exiting={FadeOut.duration(250)} numberOfLines={1} style={[styles.liveText, LABEL_SHADOW]}>
        {text}
      </Animated.Text>
    </Pressable>
  );
}

/**
 * Product presentation (directive, chapter 03): when a district with its own
 * feed comes into focus, its newest real posts rise beside Roxi. Nothing is
 * shown that was not published. When it has none yet, it says so and offers
 * its publish page (AX-D068); when the member must sign in to see them, it
 * says that. A failed request shows nothing rather than a false "empty".
 */
type Shown = { items: FeedItem[]; signedOut: boolean; at: number };
export function Showcase({ district, name, bottom, onOpen, fallback }: { district: string | null; name?: string; bottom: number; onOpen: (path: string) => void; fallback: ReactNode }) {
  const [shown, setShown] = useState<Shown | null>(null);
  const cache = useRef(new Map<string, Shown>());
  useEffect(() => {
    if (!district || !hasFeed(district)) {
      setShown(null);
      return;
    }
    const hit = cache.current.get(district);
    if (hit) setShown(hit);
    if (hit && Date.now() - hit.at < SHOWCASE_FRESH_MS) return;
    let on = true;
    if (!hit) setShown(null);
    const load = async () => {
      try {
        const feed = await fetchFeed(district);
        const next = { items: feed.items.slice(0, SHOWCASE_ITEMS), signedOut: Boolean(feed.signedOut), at: Date.now() };
        cache.current.set(district, next);
        if (on) setShown(next);
      } catch {
        /* a failed request is not an empty district: keep what was shown, or the live line */
      }
    };
    void load();
    return () => {
      on = false;
    };
  }, [district]);
  if (!district || !shown) return fallback;
  const items = shown.items;
  if (items.length === 0) {
    const publish = PUBLISH[district];
    const line = shown.signedOut ? `Entra a tu cuenta para ver lo nuevo${name ? ` en ${name}` : ''}.` : `Aún no hay publicaciones${name ? ` en ${name}` : ''}.`;
    return (
      <Animated.View key={`empty-${district}`} entering={Assemble} exiting={Dissolve} style={[styles.empty, { bottom }]}>
        <Text numberOfLines={2} style={styles.emptyText}>{line}</Text>
        {publish && !shown.signedOut ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={publish.label}
            onPress={() => {
              cue('open');
              onOpen(publish.path);
            }}
            style={styles.emptyButton}
          >
            <Text style={styles.emptyButtonText}>{publish.label}</Text>
          </Pressable>
        ) : null}
      </Animated.View>
    );
  }
  return (
    <Animated.View key={district} entering={Assemble} exiting={Dissolve} style={[styles.showcase, { bottom }]}>
      <Text style={styles.showTitle}>LO NUEVO</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingRight: NX.side }}>
        {items.map((it) => (
          <Pressable
            key={it.id}
            accessibilityRole="button"
            accessibilityLabel={`${it.title}. ${it.detail}`}
            onPress={() => {
              cue('open');
              onOpen(it.path);
            }}
            style={styles.tile}
          >
            {it.image ? <Image source={{ uri: it.image }} style={styles.tileImage} resizeMode="cover" /> : <View style={[styles.tileImage, { backgroundColor: '#0E0B07' }]} />}
            <View style={{ flex: 1 }}>
              <Text numberOfLines={2} style={styles.tileTitle}>{it.title}</Text>
              <Text numberOfLines={1} style={styles.tileDetail}>{it.detail}</Text>
            </View>
          </Pressable>
        ))}
      </ScrollView>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  live: {
    position: 'absolute', left: NX.side, right: NX.side, height: 34, flexDirection: 'row', alignItems: 'center', gap: 8,
    paddingHorizontal: 12, borderRadius: 17, backgroundColor: 'rgba(5,4,3,0.55)', borderWidth: 1, borderColor: GLASS.edge,
  },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#5FE0A5', boxShadow: '0 0 8px #5FE0A5' },
  liveTag: { fontFamily: 'Geist_600SemiBold', fontSize: 12, letterSpacing: 1.4, color: GOLD.ink },
  liveText: { flex: 1, fontFamily: 'Geist_400Regular', fontSize: 13, color: INK.text },
  showcase: { position: 'absolute', left: NX.side, right: 0 },
  empty: {
    position: 'absolute', left: NX.side, right: NX.side, minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 10,
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 22, backgroundColor: 'rgba(5,4,3,0.62)', borderWidth: 1, borderColor: GLASS.edge,
  },
  emptyText: { flex: 1, fontFamily: 'Geist_400Regular', fontSize: 13, color: INK.text },
  emptyButton: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 16, borderWidth: 1, borderColor: 'rgba(250,210,110,0.55)', backgroundColor: 'rgba(250,210,110,0.10)' },
  emptyButtonText: { fontFamily: 'Geist_600SemiBold', fontSize: 12, color: GOLD.ink },
  showTitle: { fontFamily: 'Geist_600SemiBold', fontSize: 12, letterSpacing: 1.6, color: GOLD.ink, marginBottom: 6 },
  tile: {
    width: TILE * 1.6, height: 64, flexDirection: 'row', alignItems: 'center', gap: 8, padding: 6, borderRadius: 14,
    backgroundColor: 'rgba(6,5,4,0.78)', borderWidth: 1, borderColor: GLASS.edge, borderTopColor: 'rgba(250,210,110,0.5)',
  },
  tileImage: { width: 52, height: 52, borderRadius: 10 },
  tileTitle: { fontFamily: 'Geist_500Medium', fontSize: 13, lineHeight: 17, color: INK.text },
  tileDetail: { fontFamily: 'GeistMono_400Regular', fontSize: 12, color: GOLD.ink },
});
