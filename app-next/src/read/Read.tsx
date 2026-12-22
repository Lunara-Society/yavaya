import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { failed } from '../alerts/health';
import { done, press, tap, tick, useStill, wrong } from '../hub/feel';
import { Icon, type IconName } from '../hub/icons';
import { Gold, Note, Quiet, Rise, Room, Slab, Waiting, styles as kit } from '../hub/kit';
import { gold, ink, obsidian, words } from '../hub/material';
import { call, callShort, share } from '../hub/outside';
import type { ToolProps } from '../hub/registry';
import { useLocal } from '../local/store';
import { hourWords } from '../salud/careFacts';
import { leaveForCare } from '../salud/careStart';
import { momentWords } from '../salud/companyFacts';
import { LANGUAGES, READ as W } from '../words/read';
import { Paper } from './Paper';
import { canRead, dropPaper, hasDictionary, readPaper, toSpanish } from './reader';
import { findsIn, foreignOf, isBlurry, pieceAt, piecesOf, saidAs, type Find, type Page, type Piece } from './readFacts';
import { useReadAloud } from './useReadAloud';

/**
 * "Leeme este papel": for who does not read, does not see well, or got a letter in another language. A photo of the paper,
 * and the phone reads it out loud, showing where it is. It works without signal and nothing leaves the phone.
 */
export function Read({ onBack, open }: ToolProps) {
  const [page, setPage] = useState<Page | null>(null);
  const photo = page?.uri;
  useEffect(() => () => { if (photo) dropPaper(photo); }, [photo]);
  if (!page) return <Take onBack={onBack} onPage={setPage} />;
  return <Told key={page.uri} page={page} onBack={() => setPage(null)} open={open} />;
}

const WINDOW = 0.5;

function Take({ onBack, onPage }: { onBack: () => void; onPage: (page: Page) => void }) {
  const { width, height } = useWindowDimensions();
  const [permission, request] = useCameraPermissions();
  const camera = useRef<CameraView>(null);
  const [torch, setTorch] = useState(false);
  const [photo, setPhoto] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  useEffect(() => { if (permission && !permission.granted && permission.canAskAgain) void request(); }, [permission, request]);

  const read = async (uri: string, ours: boolean) => {
    setProblem(null);
    setPhoto(uri);
    const page = await readPaper(uri);
    if (ours) dropPaper(uri);
    setPhoto(null);
    if (page?.blocks.length) { done(); return onPage(page); }
    wrong();
    if (page) dropPaper(page.uri);
    setProblem(page ? W.noLetters : W.failed);
  };
  const take = async () => {
    try {
      const shot = await camera.current?.takePictureAsync({ quality: 0.92 });
      if (shot) await read(shot.uri, true);
    } catch (error) {
      failed(error, 'read');
      setProblem(W.failed);
    }
  };
  const pick = async () => {
    const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
    if (!picked.canceled && picked.assets[0]) await read(picked.assets[0].uri, false);
  };
  if (!canRead()) return <Room title={W.title} line={W.line} onBack={onBack}><Note tone="warn">{W.old}</Note></Room>;
  const sees = permission?.granted ?? false;
  return (
    <Room title={W.title} line={W.line} onBack={onBack}
      footer={sees ? <Gold label={photo ? W.working : W.take} icon="read" disabled={photo !== null} onPress={() => { press(); void take(); }} /> : <Gold label={photo ? W.working : W.pick} icon="camera" disabled={photo !== null} onPress={() => void pick()} />}>
      {problem ? <Note tone="warn">{problem}</Note> : null}
      {permission && !sees ? <Note tone="warn">{W.denied}</Note> : null}
      {sees || photo ? (
        <View style={[styles.window, { height: height * WINDOW }]}>
          {photo ? <Image source={{ uri: photo }} style={StyleSheet.absoluteFill} resizeMode="cover" /> : <CameraView ref={camera} style={StyleSheet.absoluteFill} facing="back" enableTorch={torch} animateShutter={false} />}
          {photo ? <Looking width={width} height={height * WINDOW} /> : CORNERS.map((corner) => <View key={corner.key} pointerEvents="none" style={[styles.corner, corner.style]} />)}
        </View>
      ) : null}
      <Text style={words.soft}>{W.point}</Text>
      {sees ? (
        <View style={kit.pair}>
          <View style={kit.grow}><Quiet label={W.torch} icon="bolt" onPress={() => setTorch((on) => !on)} /></View>
          <View style={kit.grow}><Quiet label={W.pick} icon="camera" onPress={() => void pick()} /></View>
        </View>
      ) : null}
      <Text style={words.label}>{W.stays}</Text>
    </Room>
  );
}

/** While the letters are looked for, a bar of light goes down the paper, as in a copier. */
const PASS_MS = 1500;
const BAR = 90;
function Looking({ width, height }: { width: number; height: number }) {
  const still = useStill();
  const at = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (still) return undefined;
    const pass = Animated.loop(Animated.sequence([1, 0].map((toValue) => Animated.timing(at, { toValue, duration: PASS_MS, easing: Easing.inOut(Easing.quad), useNativeDriver: true }))));
    pass.start();
    return () => pass.stop();
  }, [at, still]);
  if (still) return <View style={styles.waiting}><Waiting /></View>;
  return <Animated.View pointerEvents="none" style={[styles.bar, { width, transform: [{ translateY: at.interpolate({ inputRange: [0, 1], outputRange: [-BAR, height] }) }] }]} />;
}

/** The paper takes this much of the window, and the sentence being said is written under it. */
const STAGE = 0.4;
const SIZES = { normal: 25, big: 36 };
const LEADING = 1.36;

function Told({ page, onBack, open }: { page: Page; onBack: () => void; open: ToolProps['open'] }) {
  const { width, height } = useWindowDimensions();
  const [slow, setSlow] = useLocal('leer-despacio', false);
  const [big, setBig] = useLocal('leer-grande', false);
  const written = useMemo(() => piecesOf(page), [page]);
  const foreign = useMemo(() => foreignOf(page), [page]);
  const [spanish, setSpanish] = useState<readonly Piece[] | null>(null);
  const [asIs, setAsIs] = useState(false);
  const pieces = spanish ?? written;
  const voice = foreign && !spanish ? LANGUAGES[foreign]!.voice : 'es';
  const { at, playing, mute, play, pause } = useReadAloud(pieces, voice, slow);
  const finds = useMemo(() => findsIn(written, new Date(), foreign ?? 'es'), [foreign, written]);
  const waits = foreign !== null && !spanish && !asIs;

  // They asked for it to be read: it starts by itself. In another language, it first asks which way.
  const started = useRef<readonly Piece[] | null>(null);
  useEffect(() => {
    if (waits || started.current === pieces) return;
    started.current = pieces;
    play({ piece: 0, word: 0 });
  }, [pieces, play, waits]);

  const piece = at ? pieces[at.piece] ?? null : null;
  const step = (by: number) => { tick(); play({ piece: Math.max(0, Math.min(pieces.length - 1, (at?.piece ?? (by > 0 ? -1 : 0)) + by)), word: 0 }); };
  const remind = (find: Find) => {
    if (find.kind === 'medicine') leaveForCare({ medicine: { name: find.name, dose: find.dose, times: find.times } });
    if (find.kind === 'visit') leaveForCare({ visit: { at: find.at, hasHour: find.hasHour } });
    pause();
    open('care');
  };
  const size = SIZES[big ? 'big' : 'normal'];
  return (
    <Room title={W.title} onBack={onBack}
      stage={<Paper page={page} piece={piece} word={at?.word ?? 0} width={width - 36} height={height * STAGE} onTouch={(x, y) => play({ piece: pieceAt(pieces, x, y), word: 0 })} />}
      footer={(
        <View style={styles.keys}>
          <Key icon="before" label={W.previous} disabled={waits} onPress={() => step(-1)} />
          <Key icon={playing ? 'pause' : 'play'} label={playing ? W.pause : W.play} disabled={waits} large onPress={() => { press(); if (playing) pause(); else play(); }} />
          <Key icon="after" label={W.skip} disabled={waits} onPress={() => step(1)} />
        </View>
      )}>
      {waits && foreign ? <Foreign language={foreign} texts={written.map((item) => item.text)} onSpanish={(texts) => setSpanish(written.map((item, i) => saidAs(item, texts[i] ?? item.text)))} onAsIs={() => setAsIs(true)} /> : null}
      {spanish ? <Note>{W.machine}</Note> : null}
      {mute ? <Note tone="warn">{W.noVoice}</Note> : null}
      {waits ? null : (
        <>
          <Said piece={piece ?? pieces[0] ?? null} word={piece ? at!.word : -1} size={size} />
          <View style={kit.pair}>
            <View style={kit.grow}><Quiet label={slow ? W.normal : W.slower} icon="voice" onPress={() => { setSlow(!slow); if (playing) pause(); }} /></View>
            <View style={kit.grow}><Quiet label={big ? W.smaller : W.bigger} icon="search" onPress={() => setBig(!big)} /></View>
          </View>
        </>
      )}
      {isBlurry(page) ? <Note tone="warn">{W.blurry}</Note> : null}
      {finds.map((find, order) => <Rise key={`${find.kind}${order}`} order={order}><Found find={find} onRemind={() => remind(find)} /></Rise>)}
      <View style={kit.pair}>
        <View style={kit.grow}><Quiet label={W.send} icon="share" onPress={() => { pause(); void share(pieces.map((item) => item.text).join('\n\n')); }} /></View>
        <View style={kit.grow}><Quiet label={W.another} icon="camera" onPress={onBack} /></View>
      </View>
      <Text style={words.label}>{W.careful}</Text>
      <Text style={words.label}>{W.stays}</Text>
    </Room>
  );
}

/** What is being said, in large letters, with the word of this moment in gold. */
function Said({ piece, word, size }: { piece: Piece | null; word: number; size: number }) {
  if (!piece) return null;
  return (
    <Text style={[styles.said, { fontSize: size, lineHeight: size * LEADING }]}>
      {piece.places.map((place, i) => (
        <Text key={place.from} style={i === word ? styles.now : i < word ? styles.before : null}>{piece.text.slice(place.from, piece.places[i + 1]?.from ?? piece.text.length)}</Text>
      ))}
    </Text>
  );
}

function Key({ icon, label, onPress, large = false, disabled = false }: { icon: IconName; label: string; onPress: () => void; large?: boolean; disabled?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} onPressIn={tap} onPress={onPress} style={({ pressed }) => [large ? [gold, styles.large] : [obsidian, styles.small], pressed && styles.down, disabled && styles.dim]}>
      <Icon name={icon} size={large ? 34 : 28} tint={large ? ink.onGold : ink.title} weight={large ? 2.2 : 1.8} />
    </Pressable>
  );
}

function Foreign({ language, texts, onSpanish, onAsIs }: { language: string; texts: string[]; onSpanish: (texts: string[]) => void; onAsIs: () => void }) {
  const [knows, setKnows] = useState(true);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState(false);
  useEffect(() => { void (async () => setKnows(await hasDictionary(language)))(); }, [language]);
  const translate = async () => {
    setBusy(true);
    setProblem(false);
    const said = await toSpanish(texts, language);
    setBusy(false);
    if (said) { done(); return onSpanish(said); }
    wrong();
    setProblem(true);
  };
  return (
    <Slab>
      <Text style={words.heading}>{W.foreign(LANGUAGES[language]!.name)}</Text>
      {knows ? null : <Text style={words.soft}>{W.dictionary}</Text>}
      {problem ? <Note tone="warn">{W.noDictionary}</Note> : null}
      <Gold label={busy ? W.translating : W.toSpanish} icon="page" busy={busy} onPress={() => void translate()} />
      <Quiet label={W.asItIs} icon="voice" onPress={onAsIs} />
    </Slab>
  );
}

function Found({ find, onRemind }: { find: Find; onRemind: () => void }) {
  if (find.kind === 'phone') return <Quiet label={W.call(find.shown)} icon="phone" onPress={() => void (find.dial.startsWith('+') ? call(find.dial) : callShort(find.dial))} />;
  const medicine = find.kind === 'medicine';
  return (
    <Slab>
      <Text style={words.label}>{medicine ? W.medicine : W.visit}</Text>
      <Text style={words.heading}>{medicine ? find.name : momentWords(find.at.toISOString())}</Text>
      {medicine ? <Text style={words.body}>{[find.dose, find.times.map(hourWords).join(', ')].filter(Boolean).join(' · ')}</Text> : null}
      {medicine ? <Text style={words.label}>{W.medicineLine}</Text> : null}
      <Quiet label={medicine ? W.remind : W.remindVisit} icon={medicine ? 'pill' : 'clock'} onPress={onRemind} />
    </Slab>
  );
}

const ARM = 44;
const corner = (style: object) => ({ key: JSON.stringify(style), style });
const CORNERS = [
  corner({ top: 18, left: 18, borderTopWidth: 4, borderLeftWidth: 4, borderTopLeftRadius: 14 }),
  corner({ top: 18, right: 18, borderTopWidth: 4, borderRightWidth: 4, borderTopRightRadius: 14 }),
  corner({ bottom: 18, left: 18, borderBottomWidth: 4, borderLeftWidth: 4, borderBottomLeftRadius: 14 }),
  corner({ bottom: 18, right: 18, borderBottomWidth: 4, borderRightWidth: 4, borderBottomRightRadius: 14 }),
];

const styles = StyleSheet.create({
  window: { borderRadius: 26, overflow: 'hidden', backgroundColor: '#07090D' },
  corner: { position: 'absolute', width: ARM, height: ARM, borderColor: ink.gold },
  bar: { position: 'absolute', left: 0, top: 0, height: BAR, backgroundImage: 'linear-gradient(180deg, rgba(255,214,140,0) 0%, rgba(255,214,140,0.34) 82%, rgba(255,240,206,0.9) 98%, rgba(255,214,140,0) 100%)' },
  waiting: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(4,6,10,0.5)' } as object,
  keys: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 26 },
  small: { width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center' },
  large: { width: 78, height: 78, borderRadius: 39, alignItems: 'center', justifyContent: 'center' },
  down: { transform: [{ scale: 0.95 }] },
  dim: { opacity: 0.4 },
  said: { color: ink.text, fontWeight: '500' },
  now: { color: '#FFD98C' },
  before: { color: ink.soft },
});
