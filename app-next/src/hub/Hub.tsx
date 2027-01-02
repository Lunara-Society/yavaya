import { useState } from 'react';
import { STUDIO as W } from '../words/studio';
import { Image, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Miniature } from '../market/Light';
import { districtSize, districtId, finishFor } from '../market/interiors';
import { Sculpture } from '../market/Sculpture';
import { Interior } from './Interior';
import { useFilmBack } from '../market/useFilmBack';
import { Santuario } from './Santuario';
import { S } from '../strings';
import { driver } from '../roxi/driver';
import { BodyStage } from '../salud/BodyStage';
import { DISTRICTS, H, TOOLS as TOOL_WORDS } from '../words/hubs';
import { useStill } from './feel';
import { Icon } from './icons';
import { Heading, Note, Quiet, Rise, Room, Slab, Waiting, styles as kit } from './kit';
import { ink, recess, words } from './material';
import { NowLine } from './NowLine';
import { WorkBoard } from '../work/WorkBoard';
import { ROOMS, TOOLS } from './registry';
import { useServer } from './server';
import { openPage } from '../links/page';

/**
 * A district's room: something real on the table that turns under a finger, what is happening there
 * now, and its tools, the most useful first and largest.
 */
type Box = { x: number; y: number; width: number; height: number };
type Props = { turnModels:boolean; district: string; active: boolean; open: (tool: string, start?: string, box?: Box) => void; onBack: () => void };

const POSTS = 4;

export function Hub({ district, active, open, onBack, turnModels }: Props) {
  const {exit,back}=useFilmBack(onBack);
  const room = ROOMS[district]!;
  const said = DISTRICTS[district]!;
  if (room.stage === 'empty') {
    return <Room page={district} title={said.title} accent={finishFor(district).light} onBack={onBack}>{null}</Room>;
  }
  const [first, ...rest] = room.tools;
  return (
    <Room page={district} accent={finishFor(district).light} title={said.title} line={said.line} onBack={back}
      action={(
        <>
          <Pressable accessibilityRole="button" accessibilityLabel={TOOL_WORDS.ask!.title} onPress={() => open('ask')} hitSlop={8} style={styles.corner}><Icon name="search" size={24} tint={ink.gold} /></Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={H.safety} onPress={() => open('safety')} hitSlop={8} style={styles.corner}><Icon name="shield" size={24} tint={ink.soft} /></Pressable>
        </>
      )}
      stage={district === 'santuario' ? <Santuario active={active} fadeExit={exit}/> : <Table key={district} district={district} turnModels={turnModels} active={active} open={open} />}>
      <NowLine district={district} active={active} open={open} />
      {district === 'trabajo' && <WorkBoard active={active} />}
      {first ? <Rise order={0}><ToolSlab district={district} id={first} open={open} leading /></Rise> : null}
      {rest.map((id, index) => <Rise key={id} order={index + 1}><ToolSlab district={district} id={id} open={open} /></Rise>)}
      {district !== 'trabajo' && room.posts ? <Posts room={room.posts} open={open} district={district} active={active} /> : null}
      <Quiet label={H.webPage} icon="next" onPress={() => void openPage(room.path)} />
    </Room>
  );
}

function Table({ district, active, open, turnModels }: Pick<Props, 'district' | 'active' | 'open' | 'turnModels'>) {
  const [paused,pause]=useState(false);
  const still = useStill();
  const { width, height, fontScale } = useWindowDimensions();
  const id = districtId(district);
  const body = ROOMS[district]!.stage === 'body';
  // Low frame-rate mode can turn off the room effects without replacing the
  // foreground turntable. Directo, screen readers and reduced motion stay still.
  const turn=turnModels && active;
  const size = districtSize(width, height, fontScale, body?still:!turnModels);
  if (id < 0) return null;
  return (
    <Interior district={district} motion={!still && active}>
      {body && !still && active ? (
        <BodyStage height={Math.min(420, Math.round(height * .43))} active still={false}
          onPick={(zone) => { if (zone !== null) open('sheet', String(zone)); }} />
      ) : body ? (
        // Never wait for an OpenGL surface on the lighter path. The same
        // sheet, with its zone picker, stays a single tap away.
        <Pressable accessibilityRole="button" accessibilityLabel={TOOL_WORDS.sheet!.title}
          onPress={() => open('sheet')} style={[styles.table, {height:size+24}]}>
          <Sculpture id={id} size={size}/>
        </Pressable>
      ) : (
        <View style={[styles.table,{height:size+24}]}>
          {turn ? <>
            <Miniature id={id} size={size} live={!paused} interactive />
            <Pressable accessibilityRole="button" accessibilityLabel={paused?W.resumeModel:W.pauseModel}
              onPress={()=>pause(value=>!value)} style={[styles.corner,styles.spin]}>
              <View style={styles.disc}>
                <Icon name={paused?'play':'pause'} size={17} tint={finishFor(district).light}/>
              </View>
            </Pressable>
          </> : <Sculpture id={id} size={size}/>}
        </View>
      )}
    </Interior>
  );
}

function ToolSlab({ id, district, open, leading = false }: { id: string; district:string; open: Props['open']; leading?: boolean }) {
  const finish = finishFor(district);
  const said = TOOL_WORDS[id];
  const tool = TOOLS[id];
  if (!said || !tool) return null;
  return (
    <Slab label={`${said.title}. ${said.line}`} onPress={(box) => open(id, undefined, box)} style={leading ? [styles.leading,{borderColor:finish.edge+'55',backgroundImage:'linear-gradient(125deg, '+finish.stone+' 0%, #0C1017 76%)'}] : styles.row}>
      <View style={[recess, leading ? styles.bigSign : styles.sign]}><Icon tint={finish.light} name={tool.icon} size={leading ? 34 : 25} weight={leading ? 1.4 : 1.6} /></View>
      <View style={kit.grow}>
        <Text style={leading ? [words.title, styles.leadingTitle, {color:finish.light}] : words.heading}>{said.title}</Text>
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
    : { id: text(item.id), title: text(item.title), detail: [item.featured === true ? S.shopFeatured : '', text(item.detail), text(item.place)].filter(Boolean).join(' · '), image: text(item.image) || null, path: text(item.path) }));
}

function Posts({ room, open, district, active }: { room: { from: 'board' | 'feed'; key: string }; open: Props['open']; district: string; active: boolean }) {
  const { data, message, loading } = useServer<unknown>(active ? `/${room.from === 'board' ? 'boards' : 'feed'}/${room.key}` : null);
  const posts = read(room.from, data);
  const show = (post: Post) => {
    if (room.from === 'board') return open('post', post.id);
    if (post.path && !driver.go(post.path)) void openPage(post.path);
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
  corner: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  spin:{position:'absolute',bottom:3,right:3},
  disc:{borderRadius:18,width:36,height:36,alignItems:'center',justifyContent:'center',
    backgroundColor:'#090B10E8',borderWidth:1,borderColor:'#DEC3984A'},
  table: { alignItems: 'center', justifyContent: 'center' },
  leading: { flexDirection: 'row', alignItems:'center', gap: 14, borderWidth:StyleSheet.hairlineWidth, paddingVertical: 18 },
  leadingTitle: { fontSize: 24, lineHeight: 30 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 16 },
  sign: { width: 52, height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  bigSign: { width: 56, height: 56, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  posts: { gap: 8 },
  post: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 64, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: ink.line },
  picture: { width: 58, height: 58, borderRadius: 12, backgroundColor: '#11151D' },
  pair: { flexDirection: 'row', gap: 10, marginTop: 8 },
});
