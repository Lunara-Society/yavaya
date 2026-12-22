import { useCallback, useEffect, useRef, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '../../../mobile/src/business/auth';
import { Choice, Field, Gold, Note, Quiet, Room, Waiting, styles as kit } from '../hub/kit';
import { ink, words } from '../hub/material';
import type { ToolProps } from '../hub/registry';
import { ask } from '../hub/server';
import { DISTRICTS, H } from '../words/hubs';
import { BOARD as W } from '../words/shared';

/** A district's whole board, inside the app: by corner, offered or wanted, and by word. */
export type BoardPost = {
  id: string; district: string; subdistrict: string; subdistrictLabel: string; kind: string; title: string; body: string; price: string | null; town: string;
  open: boolean; author: { name: string; yayId: string } | null; own: boolean; photos: string[]; at: string; url: string;
};
type Page = { corners: Array<{ key: string; label: string }>; items: BoardPost[]; hasMore: boolean; page: number };

const PAUSE_MS = 400;
const KINDS = [{ value: 'offer', label: W.offer }, { value: 'request', label: W.request }];

export function Board({ district, with: asked, onBack, open }: ToolProps) {
  const key = asked ?? district;
  const auth = useAuth();
  const [corner, setCorner] = useState<string | null>(null);
  const [kind, setKind] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [mine, setMine] = useState(false);
  const [data, setData] = useState<Page | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const turn = useRef(0);

  const load = useCallback(async (page: number) => {
    const now = ++turn.current;
    setLoading(true);
    const search = new URLSearchParams({ page: String(page), ...(corner ? { sub: corner } : {}), ...(kind ? { kind } : {}), ...(query.trim() ? { q: query.trim() } : {}), ...(mine ? { mine: '1' } : {}) });
    const reply = await ask<Page>(`/boards/${key}?${search.toString()}`);
    if (now !== turn.current) return;
    setLoading(false);
    if (!reply.ok) return setMessage(reply.message);
    setMessage(null);
    setData((before) => (page > 1 && before ? { ...reply.data, items: [...before.items, ...reply.data.items] } : reply.data));
  }, [corner, key, kind, mine, query]);

  useEffect(() => {
    const timer = setTimeout(() => void load(1), query ? PAUSE_MS : 0);
    return () => clearTimeout(timer);
  }, [load, query]);

  // Touching what is already chosen shows everything again.
  const toggle = (set: (next: string | null) => void, now: string | null) => (value: string) => set(now === value ? null : value);
  return (
    <Room title={DISTRICTS[key]?.title ?? W.title} onBack={onBack} footer={<Gold label={H.publish} icon="plus" onPress={() => open('publishPost', key)} />}>
      <Field label={W.search} value={query} onChangeText={setQuery} returnKeyType="search" autoCorrect={false} />
      <Choice options={KINDS} value={kind} onChange={toggle(setKind, kind)} />
      {data?.corners.length ? <Choice options={data.corners.map((item) => ({ value: item.key, label: item.label }))} value={corner} onChange={toggle(setCorner, corner)} /> : null}
      {auth.status === 'signed_in' ? <Choice options={[{ value: 'mine', label: W.mine }]} value={mine ? 'mine' : null} onChange={() => setMine((now) => !now)} /> : null}
      {message ? <><Note tone="warn">{message}</Note><Quiet label={H.retry} onPress={() => void load(1)} /></> : null}
      {data && data.items.length === 0 && !loading ? <Note>{corner || kind || query || mine ? W.none : H.postsNone}</Note> : null}
      <View>{data?.items.map((post) => <PostRow key={post.id} post={post} onPress={() => open('post', post.id)} />)}</View>
      {loading ? <Waiting /> : null}
      {data?.hasMore && !loading ? <Quiet label={W.more} onPress={() => void load(data.page + 1)} /> : null}
    </Room>
  );
}

function PostRow({ post, onPress }: { post: BoardPost; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${post.title}. ${post.town}`} onPress={onPress} style={({ pressed }) => [styles.row, pressed && kit.quietDown]}>
      {post.photos[0] ? <Image source={{ uri: post.photos[0] }} style={styles.picture} accessibilityIgnoresInvertColors /> : null}
      <View style={kit.grow}>
        <Text style={[words.label, { color: ink.gold }]}>{[W.kind[post.kind], post.subdistrictLabel].filter(Boolean).join(' · ')}{post.open ? '' : ` · ${W.closed}`}</Text>
        <Text style={words.body} numberOfLines={2}>{post.title}</Text>
        <Text style={words.label} numberOfLines={1}>{[post.price, post.town].filter(Boolean).join(' · ')}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 78, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: ink.line },
  picture: { width: 72, height: 72, borderRadius: 14, backgroundColor: '#11151D' },
});
