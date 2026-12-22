import { File } from 'expo-file-system';
import { useVideoPlayer, VideoView } from 'expo-video';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Image, Pressable, ScrollView, Share, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useAuth } from '../../../mobile/src/business/auth';
import { SERVER_URL } from '../../../mobile/src/core/env';
import { count } from '../alerts/health';
import { done, tap, wrong } from '../hub/feel';
import { Field, Gold, Heading, Note, Quiet, Room, styles as kit, Waiting } from '../hub/kit';
import { Icon } from '../hub/icons';
import { gold, ink, obsidian, recess, words } from '../hub/material';
import { useServer } from '../hub/server';
import { SignedIn } from '../hub/SignIn';
import { driver } from '../roxi/driver';
import { PUBLISH as W } from '../words/film';
import { captionOf, megabytes, type FilmData, type Thing } from './filmFacts';
import { sendVideo, untilLive } from './send';

/**
 * The last step for any video, filmed just now or made with Roxi: what it sells, what it says, and one press.
 * Until that press nothing leaves the phone.
 */
const FRAME = 9 / 16;
type Step = { at: 'choosing' } | { at: 'sending'; part: number } | { at: 'preparing' | 'live' | 'slow'; id: string };

export function Publish({ uri, sells, again, onBack }: { uri: string; sells?: string; again?: () => void; onBack: () => void }) {
  const auth = useAuth();
  const signed = auth.status === 'signed_in';
  const work = usePublishing(uri, sells, signed);
  const ready = signed && work.step.at === 'choosing' && work.data?.open;
  return (
    <Room title={W.title} line={W.line} onBack={onBack} stage={<Playing uri={uri} />}
      footer={ready ? <><Gold label={W.go} icon="film" onPress={() => void work.publish()} /><Text style={[words.label, styles.center]}>{W.weight(megabytes(work.weight))}</Text></> : undefined}>
      <SignedIn why={W.signIn}><Choosing work={work} again={again} /></SignedIn>
    </Room>
  );
}

function Playing({ uri }: { uri: string }) {
  const { width } = useWindowDimensions();
  const player = useVideoPlayer(uri, (made) => { made.loop = true; made.play(); });
  const side = Math.min(width * 0.5, 240);
  return (
    <View style={styles.stage}>
      <View accessible accessibilityLabel={W.scene} style={[obsidian, styles.film, { width: side, height: side / FRAME }]}>
        <VideoView player={player} contentFit="cover" nativeControls={false} style={StyleSheet.absoluteFill} />
      </View>
    </View>
  );
}

/** What is being published and how far it has come. */
function usePublishing(uri: string, sells: string | undefined, signed: boolean) {
  const { data, message, loading } = useServer<FilmData>(signed ? '/film' : null);
  const [thing, setThing] = useState<Thing | null>(null);
  const [caption, setCaption] = useState<string | null>(null);
  const [step, setStep] = useState<Step>({ at: 'choosing' });
  const [problem, setProblem] = useState<string | null>(null);
  const running = useRef<AbortController | null>(null);
  const things = useMemo(() => (data?.links ?? []).map((link) => (link.title ? link : { ...link, title: W.services })), [data]);
  const weight = useMemo(() => { try { return new File(uri).size ?? 0; } catch { return 0; } }, [uri]);
  // Whoever came from an advert is already selling that; whoever has only one thing, that one.
  useEffect(() => { setThing((before) => before ?? things.find((link) => link.id === sells) ?? (things.length === 1 ? things[0]! : null)); }, [sells, things]);
  useEffect(() => () => running.current?.abort(), []);

  const says = caption ?? captionOf(thing);
  const publish = async () => {
    if (data && weight > data.limits.bytes) { wrong(); return setProblem(W.tooHeavy(megabytes(data.limits.bytes))); }
    const stop = new AbortController();
    running.current = stop;
    setProblem(null);
    setStep({ at: 'sending', part: 0 });
    const sent = await sendVideo(uri, { caption: says.trim(), link: thing && { type: thing.type, id: thing.id } }, (part) => setStep({ at: 'sending', part }), stop.signal);
    if (stop.signal.aborted) return setStep({ at: 'choosing' });
    if (!sent.ok) { wrong(); setProblem(sent.message); return setStep({ at: 'choosing' }); }
    count('film.sent');
    setStep({ at: 'preparing', id: sent.id });
    const look = await untilLive(sent.id, stop.signal);
    if (!look) return undefined;
    if (look.state === 'failed') { wrong(); setProblem(look.message); return setStep({ at: 'choosing' }); }
    if (look.state === 'live') done();
    return setStep({ at: look.state, id: sent.id });
  };
  return { data, message, loading, thing, setThing, things, says, setCaption, step, problem, weight, publish, stop: () => running.current?.abort() };
}

function Choosing({ work, again }: { work: ReturnType<typeof usePublishing>; again?: () => void }) {
  const { data, message, loading, thing, setThing, things, says, setCaption, step, problem } = work;
  if (step.at === 'live' || step.at === 'slow') return <Out id={step.id} live={step.at === 'live'} sold={Boolean(thing)} says={says} again={again} />;
  if (step.at === 'preparing') return <><Bar part={1} /><Waiting label={W.preparing} /></>;
  if (step.at === 'sending') {
    return (
      <>
        <Bar part={step.part} />
        <Text accessibilityLiveRegion="polite" style={[words.body, styles.center]}>{W.sending(step.part)}</Text>
        <Text style={[words.soft, styles.center]}>{W.sendingHint}</Text>
        <Quiet label={W.cancel} onPress={work.stop} />
      </>
    );
  }
  if (loading && !data) return <Waiting />;
  if (data && !data.open) return <Note tone="warn">{W.closed}</Note>;
  return (
    <>
      {message ? <Note tone="warn">{message}</Note> : null}
      {problem ? <Note tone="warn">{problem}</Note> : null}
      {things.length ? (
        <>
          <Heading>{W.what}</Heading>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
            {things.map((link) => <Offer key={`${link.type}${link.id}`} thing={link} on={thing?.id === link.id} onPress={() => { tap(); setThing((before) => (before?.id === link.id ? null : link)); }} />)}
          </ScrollView>
        </>
      ) : <><Note>{W.noThings}</Note><Quiet label={W.sell} icon="plus" onPress={() => driver.show({ kind: 'sell', fields: {} })} /></>}
      <Field label={W.words} value={says} placeholder={W.wordsPlaceholder} maxLength={data?.limits.words ?? 300} multiline onChangeText={setCaption} />
      {again ? <Quiet label={W.retake} icon="camera" onPress={again} /> : null}
    </>
  );
}

function Offer({ thing, on, onPress }: { thing: Thing; on: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={[thing.title, thing.price].filter(Boolean).join('. ')} onPress={onPress} style={styles.offer}>
      <View style={[styles.pick, on && styles.picked]}>
        {thing.image ? <Image source={{ uri: thing.image }} style={styles.photo} accessibilityIgnoresInvertColors /> : <View style={[styles.photo, styles.plain]}><Icon name={thing.type === 'service_provider' ? 'wrench' : 'page'} /></View>}
      </View>
      <Text numberOfLines={1} style={[words.label, styles.center, on && { color: ink.gold }]}>{thing.title}</Text>
    </Pressable>
  );
}

const Bar = ({ part }: { part: number }) => <View style={[recess, styles.track]}><View style={[gold, styles.fill, { width: `${Math.max(3, part * 100)}%` }]} /></View>;

/** It is up: where to see it, and the way to send it to whoever may want it. */
function Out({ id, live, sold, says, again }: { id: string; live: boolean; sold: boolean; says: string; again?: () => void }) {
  const url = `${SERVER_URL}/mirador/v/${id}`;
  if (!live) return <><Note>{W.slow}</Note>{again ? <Quiet label={W.another} icon="camera" onPress={again} /> : null}</>;
  return (
    <>
      <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={[words.title, styles.center]}>{W.live}</Text>
      <Text style={[words.soft, styles.center]}>{sold ? W.liveHint : W.liveAlone}</Text>
      <Gold label={W.share} icon="share" onPress={() => void Share.share({ message: [says, url].filter(Boolean).join('\n') })} />
      <Quiet label={W.see} icon="film" onPress={() => void WebBrowser.openBrowserAsync(url)} />
      {again ? <Quiet label={W.another} icon="camera" onPress={again} /> : null}
    </>
  );
}

const PICK = 92;
const styles = StyleSheet.create({
  stage: { alignItems: 'center', paddingVertical: 6 },
  film: { borderRadius: 24, overflow: 'hidden', backgroundColor: '#000', boxShadow: '0 24px 40px rgba(0,0,0,0.65)' },
  center: { textAlign: 'center' },
  row: { gap: 12, paddingVertical: 4 },
  offer: { width: PICK, gap: 6 },
  pick: { width: PICK, height: PICK, borderRadius: 18, padding: 3 },
  picked: { backgroundColor: ink.gold },
  photo: { flex: 1, borderRadius: 15, backgroundColor: '#11151D' },
  plain: { alignItems: 'center', justifyContent: 'center' },
  track: { height: 12, borderRadius: 6, overflow: 'hidden' },
  fill: { height: 12, borderRadius: 6 },
});
