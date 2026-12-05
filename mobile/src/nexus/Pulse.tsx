/* eslint-disable ts-patterns/no-magic-numbers -- a style and timing table: the live line's beat and the showcase's measures, each named once below */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { fetchGoMap, fetchLive, type GoLiveMap, type LiveItem } from '../business/public';
import { fetchFeed, hasFeed, type FeedItem } from '../business/feed';
import { cue } from '../motion/cues';
import { GLASS, GOLD, INK, LABEL_SHADOW, NX } from './theme';
import { Assemble, Dissolve } from '../render/materialize';

const LINE_MS = 4200;
const SHOWCASE_ITEMS = 6;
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
 * shown that was not published.
 */
export function Showcase({ district, bottom, onOpen, fallback }: { district: string | null; bottom: number; onOpen: (path: string) => void; fallback: ReactNode }) {
  const [items, setItems] = useState<FeedItem[] | null>(null);
  const cache = useRef(new Map<string, FeedItem[]>());
  useEffect(() => {
    if (!district || !hasFeed(district)) {
      setItems(null);
      return;
    }
    const hit = cache.current.get(district);
    if (hit) {
      setItems(hit);
      return;
    }
    let on = true;
    setItems(null);
    const load = async () => {
      try {
        const list = (await fetchFeed(district)).items.slice(0, SHOWCASE_ITEMS);
        cache.current.set(district, list);
        if (on) setItems(list);
      } catch {
        if (on) setItems([]);
      }
    };
    void load();
    return () => {
      on = false;
    };
  }, [district]);
  if (!items || items.length === 0) return fallback;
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
  showTitle: { fontFamily: 'Geist_600SemiBold', fontSize: 12, letterSpacing: 1.6, color: GOLD.ink, marginBottom: 6 },
  tile: {
    width: TILE * 1.6, height: 64, flexDirection: 'row', alignItems: 'center', gap: 8, padding: 6, borderRadius: 14,
    backgroundColor: 'rgba(6,5,4,0.78)', borderWidth: 1, borderColor: GLASS.edge, borderTopColor: 'rgba(250,210,110,0.5)',
  },
  tileImage: { width: 52, height: 52, borderRadius: 10 },
  tileTitle: { fontFamily: 'Geist_500Medium', fontSize: 13, lineHeight: 17, color: INK.text },
  tileDetail: { fontFamily: 'GeistMono_400Regular', fontSize: 12, color: GOLD.ink },
});
