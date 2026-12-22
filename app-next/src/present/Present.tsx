import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Image, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { count, failed } from '../alerts/health';
import { Publish } from '../film/Publish';
import { done, tap, useStill, wrong } from '../hub/feel';
import { Field, Gold, Heading, Note, Quiet, Room, styles as kit } from '../hub/kit';
import { gold, ink, obsidian, recess, words } from '../hub/material';
import { useTown } from '../hub/PlaceField';
import { PhotoStrip, type Photo } from '../hub/photos';
import type { ToolProps } from '../hub/registry';
import { useServer } from '../hub/server';
import type { StallData } from '../stall/stallFacts';
import { PRESENT as W } from '../words/shared';
import { canPresent, present, stopPresenting } from './presenter';

/** "Roxi presenta tu producto": what will be seen is shown first, on a still of the same film; then the phone makes the video. */
type Chosen = { photo: string | null; title: string; price: string; place: string; id?: string };
const NONE: Chosen = { photo: null, title: '', price: '', place: '' };
const FRAME = 9 / 16;
/** Where she holds it and how large, as a share of the film's width: the numbers of modules/presenter and its track.json. */
const HELD = { x: 853 / 1080, y: 515 / 1920, side: 360 / 1080 };
const STILL = require('../../assets/roxi/present-still.jpg');

/** A product's photo lives on the server: the phone needs it at hand to put it in the film. */
async function bring(uri: string): Promise<string> {
  if (!uri.startsWith('http')) return uri;
  const place = new File(Paths.cache, 'presenta-foto.jpg');
  if (place.exists) place.delete();
  return (await File.downloadFileAsync(uri, place)).uri;
}

export function Present({ with: sells, onBack }: ToolProps) {
  const { width } = useWindowDimensions();
  const { data } = useServer<StallData>('/stall');
  const [town] = useTown();
  const [chosen, setChosen] = useState<Chosen>(NONE);
  const [own, setOwn] = useState<Photo | null>(null);
  const [part, setPart] = useState<number | null>(null);
  const [film, setFilm] = useState<string | null>(null);
  const [going, setGoing] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const change = (next: Partial<Chosen>) => { setProblem(null); setChosen((before) => ({ ...before, ...next })); };
  useEffect(() => stopPresenting, []);
  useEffect(() => { if (town) setChosen((before) => (before.place ? before : { ...before, place: town.context.split(', ').length > 1 ? `${town.name}, ${town.context.split(', ').at(-1)}` : town.name })); }, [town]);

  const items = useMemo(() => (data?.items ?? []).filter((item) => item.image), [data]);
  // Opened from an advert: it is already in her hand.
  useEffect(() => {
    const item = items.find(({ id }) => id === sells);
    if (item) setChosen((before) => (before.photo ? before : { ...before, photo: item.image, title: item.title, price: item.price, id: item.id }));
  }, [items, sells]);
  const ready = Boolean(chosen.photo && chosen.title.trim());
  const make = async () => {
    if (!chosen.photo || !ready) { wrong(); return setProblem(W.missing); }
    setProblem(null);
    setPart(0);
    try {
      const made = await present({ photo: await bring(chosen.photo), title: chosen.title.trim(), price: chosen.price.trim(), place: chosen.place.trim(), foot: W.foot }, setPart);
      if ('uri' in made) { done(); count('present.made'); setFilm(made.uri); }
      if ('failed' in made) setProblem(canPresent() ? W.failed : W.old);
    } catch (error) {
      failed(error, 'present-photo');
      setProblem(W.failed);
    }
    setPart(null);
  };

  // Small enough for the film and the products to choose from to be seen together.
  const side = Math.min(width * 0.6, 280);
  if (film && going) return <Publish uri={film} sells={chosen.id} onBack={() => setGoing(false)} />;
  if (film) return <Finished film={film} side={Math.min(width - 70, 330)} onBack={onBack} publish={() => setGoing(true)} again={() => setFilm(null)} />;
  return (
    <Room title={W.title} line={W.line} onBack={onBack}
      stage={<Preview side={side} chosen={chosen} part={part} />}
      footer={part === null ? <Gold label={W.make} icon="film" onPress={() => void make()} /> : <Quiet label={W.stop} onPress={stopPresenting} />}>
      {part === null ? null : <Text accessibilityLiveRegion="polite" style={[words.soft, styles.center]}>{W.wait}</Text>}
      {problem ? <Note tone="warn">{problem}</Note> : null}
      {items.length ? (
        <>
          <Heading>{W.mine}</Heading>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
            {items.map((item) => {
              const on = chosen.photo === item.image;
              return (
                <Pressable key={item.id} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${item.title}. ${item.price}`} onPress={() => { tap(); setOwn(null); change({ photo: item.image, title: item.title, price: item.price, id: item.id }); }} style={[styles.pick, on && styles.picked]}>
                  <Image source={{ uri: item.image! }} style={styles.photo} accessibilityIgnoresInvertColors />
                </Pressable>
              );
            })}
          </ScrollView>
        </>
      ) : null}
      <PhotoStrip photos={own ? [own] : []} most={1} first={items.length ? W.other : W.photo} hint={W.photoHint} onChange={(photos) => { const photo = photos[0] ?? null; setOwn(photo); change({ photo: photo?.uri ?? null, id: undefined }); }} />
      <Field label={W.name} value={chosen.title} placeholder={W.namePlaceholder} maxLength={60} onChangeText={(title) => change({ title })} />
      <View style={kit.pair}>
        <Field style={kit.grow} label={W.price} value={chosen.price} placeholder={W.pricePlaceholder} maxLength={24} onChangeText={(price) => change({ price })} />
      </View>
      <Field label={W.place} value={chosen.place} maxLength={44} onChangeText={(place) => change({ place })} />
    </Room>
  );
}

/** The film as it will be: her still, the product in her hand, the words underneath. While it is being made, a line of gold fills under it. */
function Preview({ side, chosen, part }: { side: number; chosen: Chosen; part: number | null }) {
  const still = useStill();
  const fly = useRef(new Animated.Value(chosen.photo ? 1 : 0)).current;
  useEffect(() => {
    if (!chosen.photo) { fly.setValue(0); return; }
    if (still) { fly.setValue(1); return; }
    fly.setValue(0);
    Animated.spring(fly, { toValue: 1, stiffness: 90, damping: 14, mass: 1, useNativeDriver: true }).start();
  }, [chosen.photo, fly, still]);
  const held = side * HELD.side;
  const between = (from: number | string, to: number | string) => fly.interpolate({ inputRange: [0, 1], outputRange: [from, to] as string[] });
  return (
    <View style={styles.stage}>
      <View accessible accessibilityLabel={W.scene} style={[styles.film, { width: side, height: side / FRAME }]}>
        <Image source={STILL} style={StyleSheet.absoluteFill} resizeMode="cover" accessibilityIgnoresInvertColors />
        {chosen.photo ? (
          <Animated.View style={[styles.card, { width: held, height: held, left: side * HELD.x - held / 2, top: (side / FRAME) * HELD.y - held / 2, opacity: fly, transform: [{ perspective: 900 }, { translateX: between(side * 0.35, 0) as never }, { translateY: between(side * 0.7, 0) as never }, { rotateY: between('-78deg', '-7deg') as never }, { scale: between(0.62, 1) as never }] }]}>
            <Image source={{ uri: chosen.photo }} style={styles.inside} accessibilityIgnoresInvertColors />
          </Animated.View>
        ) : null}
        <View style={styles.shade} />
        <View style={styles.words}>
          <Text numberOfLines={2} adjustsFontSizeToFit style={styles.name}>{chosen.title.trim() || W.namePlaceholder.replace('Ej.: ', '')}</Text>
          {chosen.price.trim() ? <Text style={styles.price}>{chosen.price.trim()}</Text> : null}
          {chosen.place.trim() ? <Text style={styles.place}>{chosen.place.trim()}</Text> : null}
          <Text style={styles.foot}>{W.foot}</Text>
        </View>
      </View>
      {part === null ? null : (
        <View style={[styles.wait, { width: side }]}>
          <View style={[recess, styles.track]}><View style={[gold, styles.fill, { width: `${Math.max(3, part * 100)}%` }]} /></View>
          <Text accessibilityLiveRegion="polite" style={[words.body, styles.center]}>{W.making(part)}</Text>
        </View>
      )}
    </View>
  );
}

function Finished({ film, side, onBack, publish, again }: { film: string; side: number; onBack: () => void; publish: () => void; again: () => void }) {
  const player = useVideoPlayer(film, (made) => { made.loop = true; made.play(); });
  const share = async () => {
    try { await Sharing.shareAsync(film, { mimeType: 'video/mp4', dialogTitle: W.share }); } catch (error) { failed(error, 'present-share'); }
  };
  return (
    <Room title={W.title} onBack={onBack} footer={<Gold label={W.share} icon="share" onPress={() => void share()} />}
      stage={<View style={styles.stage}><View style={[obsidian, styles.film, { width: side, height: side / FRAME }]}><VideoView player={player} contentFit="cover" nativeControls={false} style={StyleSheet.absoluteFill} /></View></View>}>
      <Text style={[words.soft, styles.center]}>{W.shareHint}</Text>
      <Quiet label={W.publish} icon="stall" onPress={publish} />
      <Quiet label={W.again} icon="film" onPress={again} />
    </Room>
  );
}

const PICK = 92;
const styles = StyleSheet.create({
  stage: { alignItems: 'center', gap: 14, paddingVertical: 6 },
  film: { borderRadius: 24, overflow: 'hidden', backgroundColor: '#000', boxShadow: '0 24px 40px rgba(0,0,0,0.65)' },
  card: { position: 'absolute', borderRadius: 11, boxShadow: '0 10px 14px rgba(0,0,0,0.6)' },
  inside: { flex: 1, borderRadius: 11, borderWidth: 1, borderColor: '#D9B878' },
  shade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '50%', backgroundImage: 'linear-gradient(0deg, rgba(4,5,8,0.96) 0%, rgba(4,5,8,0.9) 34%, rgba(4,5,8,0.5) 64%, rgba(4,5,8,0) 100%)' },
  words: { position: 'absolute', left: '7.8%', right: '7.8%', bottom: '9.5%', gap: 1 },
  name: { fontFamily: 'serif', fontSize: 28, lineHeight: 33, color: '#F7EBD3' },
  price: { fontSize: 17, lineHeight: 22, fontWeight: '700', color: '#E8C784' },
  place: { fontSize: 11, lineHeight: 15, color: '#D8D2C6' },
  foot: { fontSize: 10.5, lineHeight: 15, fontWeight: '600', color: '#E8C784', marginTop: 5 },
  wait: { gap: 10 },
  track: { height: 12, borderRadius: 6, overflow: 'hidden' },
  fill: { height: 12, borderRadius: 6 },
  center: { textAlign: 'center' },
  row: { gap: 10, paddingVertical: 4 },
  pick: { width: PICK, height: PICK, borderRadius: 18, padding: 3 },
  picked: { backgroundColor: ink.gold },
  photo: { flex: 1, borderRadius: 15, backgroundColor: '#11151D' },
});
