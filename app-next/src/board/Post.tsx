import { useState } from 'react';
import { Image, Linking, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Fact, Gold, Note, Quiet, Room, Sure, Waiting } from '../hub/kit';
import { ink, words } from '../hub/material';
import { share } from '../hub/outside';
import type { ToolProps } from '../hub/registry';
import { Report } from '../hub/Report';
import { ask, useServer } from '../hub/server';
import { SignedIn } from '../hub/SignIn';
import { H } from '../words/hubs';
import { SAFETY } from '../words/safety';
import { BOARD as W } from '../words/shared';
import type { BoardPost } from './Board';

/** One post: its photos, what it says, and one way to answer it. */
type Answer = { post: BoardPost; contact: string | null; signIn: boolean };

export function Post({ with: id, onBack }: ToolProps) {
  const { width } = useWindowDimensions();
  const { data, message, loading, reload } = useServer<Answer>(id ? `/boards/post/${id}` : null);
  const [reporting, setReporting] = useState(false);
  const post = data?.post;
  if (!post) return <Room title={loading ? '' : W.gone} onBack={onBack}>{loading ? <Waiting /> : <Note>{message ?? W.gone}</Note>}</Room>;
  const photo = width - 36;
  const footer = post.own || !post.open ? undefined : data.contact ? <Gold label={W.contact} icon="share" onPress={() => void Linking.openURL(data.contact!).catch(() => undefined)} /> : undefined;
  const close = async () => { const reply = await ask(`/boards/post/${post.id}`, {}, 'DELETE'); if (reply.ok) reload(); };
  return (
    <Room title={post.title} line={[W.kind[post.kind], post.subdistrictLabel, post.open ? '' : W.closed].filter(Boolean).join(' · ')} onBack={onBack} footer={footer}>
      {post.photos.length ? (
        <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} style={styles.photos}>
          {post.photos.map((uri) => <Image key={uri} source={{ uri }} style={{ width: photo, height: photo * 0.78, borderRadius: 20 }} accessibilityIgnoresInvertColors />)}
        </ScrollView>
      ) : null}
      {post.price ? <Text style={[words.title, { color: ink.gold }]}>{post.price}</Text> : null}
      <Text style={styles.body}>{post.body}</Text>
      <Fact name={W.where} value={post.town} />
      {post.author ? <Fact name={W.author} value={post.author.name} /> : null}
      {data.signIn && post.open ? <SignedIn why={W.signIn}>{null}</SignedIn> : null}
      <Quiet label={H.share} icon="share" onPress={() => void share(`${post.title}\n${post.url}`)} />
      {post.own && post.open ? <Sure label={W.close} ask={W.closeAsk} yes={H.yes} no={H.no} onYes={() => void close()} /> : null}
      {post.own ? null : <Quiet label={SAFETY.report} icon="flag" onPress={() => setReporting(true)} />}
      {reporting ? <Report kind="post" id={post.id} yayId={post.author?.yayId} onClose={(blocked) => { setReporting(false); if (blocked) onBack(); }} /> : null}
    </Room>
  );
}

const styles = StyleSheet.create({
  photos: { borderRadius: 20 },
  body: { fontSize: 17, lineHeight: 26, color: ink.text },
});
