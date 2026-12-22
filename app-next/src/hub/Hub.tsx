import * as WebBrowser from 'expo-web-browser';
import { useMemo } from 'react';
import { Image, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SERVER_URL } from '../../../mobile/src/core/env';
import { Miniature } from '../market/Light';
import { showcases } from '../market/showcase';
import { driver } from '../roxi/driver';
import { BodyStage } from '../salud/BodyStage';
import { DISTRICTS, H, TOOLS as TOOL_WORDS } from '../words/hubs';
import { useStill } from './feel';
import { Icon } from './icons';
import { Heading, Note, Quiet, Rise, Room, Slab, Waiting, styles as kit } from './kit';
import { ink, recess, words } from './material';
import { NowLine } from './NowLine';
import { ROOMS, TOOLS } from './registry';
import { useServer } from './server';

/**
 * A district's room: something real on the table that turns under a finger, what is happening there
 * now, and its tools, the most useful first and largest.
 */
type Box = { x: number; y: number; width: number; height: number };
type Props = { district: string; active: boolean; open: (tool: string, start?: string, box?: Box) => void; onBack: () => void };

const STAGE = 300;
const BODY_STAGE = 420;
const POSTS = 4;

export function Hub({ district, active, open, onBack }: Props) {
  const room = ROOMS[district]!;
  const said = DISTRICTS[district]!;
  const [first, ...rest] = room.tools;
  return (
    <Room title={said.title} line={said.line} onBack={onBack}
      action={(
        <>
          <Pressable accessibilityRole="button" accessibilityLabel={TOOL_WORDS.ask!.title} onPress={() => open('ask')} hitSlop={8} style={styles.corner}><Icon name="search" size={24} tint={ink.gold} /></Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={H.safety} onPress={() => open('safety')} hitSlop={8} style={styles.corner}><Icon name="shield" size={24} tint={ink.soft} /></Pressable>
        </>
      )}
      stage={<Table district={district} active={active} open={open} />}>
      <NowLine district={district} active={active} open={open} />
      {first ? <Rise order={0}><ToolSlab id={first} open={open} leading /></Rise> : null}
      {rest.map((id, index) => <Rise key={id} order={index + 1}><ToolSlab id={id} open={open} /></Rise>)}
      {room.posts ? <Posts room={room.posts} open={open} district={district} active={active} /> : null}
      <Quiet label={H.webPage} icon="next" onPress={() => void WebBrowser.openBrowserAsync(`${SERVER_URL}${room.path}`)} />
    </Room>
  );
}

function Table({ district, active, open }: Pick<Props, 'district' | 'active' | 'open'>) {
  const still = useStill();
  const { width } = useWindowDimensions();
  const id = useMemo(() => showcases.findIndex((entry) => entry.key === district), [district]);
  if (ROOMS[district]!.stage === 'body') {
    return <BodyStage height={BODY_STAGE} active={active} still={still} onPick={(zone) => { if (zone !== null) open('sheet', String(zone)); }} />;
  }
  const size = Math.min(width - 60, STAGE);
  return <View style={styles.table}>{id >= 0 ? <Miniature id={id} size={size} live={active && !still} interactive /> : null}</View>;
}

function ToolSlab({ id, open, leading = false }: { id: string; open: Props['open']; leading?: boolean }) {
  const said = TOOL_WORDS[id];
  const tool = TOOLS[id];
  if (!said || !tool) return null;
  return (
    <Slab label={`${said.title}. ${said.line}`} onPress={(box) => open(id, undefined, box)} style={leading ? styles.leading : styles.row}>
      <View style={[recess, leading ? styles.bigSign : styles.sign]}><Icon name={tool.icon} size={leading ? 34 : 25} weight={leading ? 1.4 : 1.6} /></View>
      <View style={kit.grow}>
        <Text style={leading ? [words.title, styles.leadingTitle] : words.heading}>{said.title}</Text>
        <Text style={words.soft}>{said.line}</Text>
      </View>
    </Slab>
  );
}

type Post = { id: string; title: string; detail: string; image: string | null; path: string | null };

/** The newest posts, from the shared board or the district's feed, in one shape. */
function read(from: 'board' | 'feed', data: unknown): Post[] {
  const items = ((data as { items?: Array<Record<string, unknown>> } | null)?.items ?? []).slice(0, POSTS);
  const text = (value: unknown) => (typeof value === 'string' ? value : '');
  return items.map((item) => (from === 'board'
    ? { id: text(item.id), title: text(item.title), detail: [text(item.price), text(item.town), text(item.subdistrictLabel)].filter(Boolean).join(' · '), image: ((item.photos as string[] | undefined) ?? [])[0] ?? null, path: null }
    : { id: text(item.id), title: text(item.title), detail: [text(item.detail), text(item.place)].filter(Boolean).join(' · '), image: text(item.image) || null, path: text(item.path) }));
}

function Posts({ room, open, district, active }: { room: { from: 'board' | 'feed'; key: string }; open: Props['open']; district: string; active: boolean }) {
  const { data, message, loading } = useServer<unknown>(active ? `/${room.from === 'board' ? 'boards' : 'feed'}/${room.key}` : null);
  const posts = read(room.from, data);
  const show = (post: Post) => {
    if (room.from === 'board') return open('post', post.id);
    if (post.path && !driver.go(post.path)) void WebBrowser.openBrowserAsync(`${SERVER_URL}${post.path}`);
  };
  return (
    <View style={styles.posts}>
      <Heading>{H.postsTitle}</Heading>
      {loading && !data ? <Waiting /> : null}
      {message && !data ? <Note>{message}</Note> : null}
      {data && posts.length === 0 ? <Note>{H.postsNone}</Note> : null}
      {posts.map((post) => (
        <Pressable key={post.id} accessibilityRole="button" accessibilityLabel={`${post.title}. ${post.detail}`} onPress={() => show(post)} style={({ pressed }) => [styles.post, pressed && kit.quietDown]}>
          {post.image ? <Image source={{ uri: post.image }} style={styles.picture} accessibilityIgnoresInvertColors /> : null}
          <View style={kit.grow}>
            <Text style={words.body} numberOfLines={2}>{post.title}</Text>
            <Text style={words.label} numberOfLines={1}>{post.detail}</Text>
          </View>
        </Pressable>
      ))}
      {room.from === 'board' ? (
        <View style={styles.pair}>
          <View style={kit.grow}><Quiet label={H.seeAll} onPress={() => open('board', district)} /></View>
          <View style={kit.grow}><Quiet label={H.publish} icon="plus" onPress={() => open('publishPost', district)} /></View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  corner: { width: 46, height: 46, alignItems: 'center', justifyContent: 'center' },
  table: { height: STAGE + 12, alignItems: 'center', justifyContent: 'center' },
  leading: { flexDirection: 'column', gap: 16, paddingVertical: 24 },
  leadingTitle: { fontSize: 28, lineHeight: 34 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 16 },
  sign: { width: 52, height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  bigSign: { width: 68, height: 68, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  posts: { gap: 8 },
  post: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 64, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: ink.line },
  picture: { width: 58, height: 58, borderRadius: 12, backgroundColor: '#11151D' },
  pair: { flexDirection: 'row', gap: 10, marginTop: 8 },
});
