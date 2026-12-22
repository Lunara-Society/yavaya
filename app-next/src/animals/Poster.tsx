import { File } from 'expo-file-system';
import * as WebBrowser from 'expo-web-browser';
import { useMemo, useRef, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Svg, { Defs, Image as SvgImage, LinearGradient, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { failed } from '../alerts/health';
import { SERVER_URL } from '../../../mobile/src/core/env';
import { wrong } from '../hub/feel';
import { Choice, Field, Gold, Note, Quiet, Room, Sure } from '../hub/kit';
import { sharePdf } from '../hub/paper';
import { PhotoStrip, type Photo } from '../hub/photos';
import { sharePicture } from '../hub/picture';
import type { ToolProps } from '../hub/registry';
import { useLocal } from '../local/store';
import { H } from '../words/hubs';
import { POSTER as W } from '../words/moments';
import { linesOf, posterHtml, type PosterSheet } from './posterPaper';

/** "Cartel de «se perdió»": drawn as it is written, then sent as a picture or printed with strips to tear off. */
type Draft = Omit<PosterSheet, 'photo'> & { photo: Photo | null };
const EMPTY: Draft = { kind: 'lost', photo: null, name: '', looks: '', where: '', when: '', phone: '', reward: '' };
const SHEET = { width: 1080, height: 1350 };

/** The picture itself, for a page that has to print without signal. */
async function pictureOf(photo: Photo): Promise<string | null> {
  try {
    return `data:image/jpeg;base64,${await new File(photo.uri).base64()}`;
  } catch (error) {
    failed(error, 'poster-photo');
    return null;
  }
}

export function Poster({ onBack }: ToolProps) {
  const { width } = useWindowDimensions();
  const [saved, setDraft] = useLocal<Draft>('cartel', EMPTY);
  // The phone may have cleared the photo it was keeping for us.
  const draft = useMemo(() => (saved.photo && !new File(saved.photo.uri).exists ? { ...saved, photo: null } : saved), [saved]);
  const drawing = useRef<Svg | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const change = (part: Partial<Draft>) => { setProblem(null); setDraft((before) => ({ ...before, ...part })); };
  const ready = Boolean(draft.photo && draft.phone.trim());
  const send = async (work: () => Promise<boolean>) => {
    if (!ready) { wrong(); return setProblem(W.missing); }
    setBusy(true);
    const worked = await work();
    setBusy(false);
    setProblem(worked ? null : H.failed);
  };
  const image = () => send(() => sharePicture(drawing, 'cartel', W.title, SHEET.width, SHEET.height));
  const pdf = () => send(async () => sharePdf(posterHtml({ ...draft, photo: draft.photo ? await pictureOf(draft.photo) : null }, W), W.title));
  const side = Math.min(width - 36, 440);
  return (
    <Room title={W.title} line={W.line} onBack={onBack} footer={<Gold label={W.image} icon="share" busy={busy} onPress={() => void image()} />}
      stage={draft.photo ? <View style={styles.sheet}><Sheet draft={draft} width={side} drawing={drawing} /></View> : undefined}>
      <Choice label={W.kind} options={(['lost', 'found'] as const).map((kind) => ({ value: kind, label: W.kinds[kind] }))} value={draft.kind} onChange={(kind) => change({ kind })} />
      <PhotoStrip photos={draft.photo ? [draft.photo] : []} most={1} first={W.photo} hint={W.photoHint} onChange={(photos) => change({ photo: photos[0] ?? null })} />
      {draft.kind === 'lost' ? <Field label={W.name} value={draft.name} placeholder={W.namePlaceholder} maxLength={24} onChangeText={(name) => change({ name })} /> : null}
      <Field label={W.looks} value={draft.looks} placeholder={W.looksPlaceholder} multiline maxLength={140} onChangeText={(looks) => change({ looks })} />
      <Field label={W.where[draft.kind]} value={draft.where} placeholder={W.wherePlaceholder} maxLength={70} onChangeText={(where) => change({ where })} />
      <Field label={W.when} value={draft.when} maxLength={40} onChangeText={(when) => change({ when })} />
      <Field label={W.phone} value={draft.phone} keyboardType="phone-pad" maxLength={20} onChangeText={(phone) => change({ phone })} />
      {draft.kind === 'lost' ? <Field label={W.reward} value={draft.reward} placeholder={W.rewardPlaceholder} maxLength={24} onChangeText={(reward) => change({ reward })} /> : null}
      {problem ? <Note tone="warn">{problem}</Note> : null}
      <Quiet label={W.pdf} icon="page" disabled={busy} onPress={() => void pdf()} />
      <Quiet label={W.publish} icon="paw" onPress={() => void WebBrowser.openBrowserAsync(`${SERVER_URL}/animals/lost/new`)} />
      {W.tips.map((tip) => <Note key={tip}>{tip}</Note>)}
      <Sure label={W.clear} ask={W.clearAsk} yes={H.yes} no={H.no} tone="warn" onYes={() => change(EMPTY)} />
    </Room>
  );
}

const PHOTO = { y: 188, height: 640 };
const LETTERS = { looks: 48, where: 44 };
const LINE = 47;

function Sheet({ draft, width, drawing }: { draft: Draft; width: number; drawing: React.RefObject<Svg | null> }) {
  const name = draft.kind === 'lost' ? draft.name.trim() : '';
  const looks = linesOf(draft.looks, LETTERS.looks, 2);
  const place = linesOf([draft.where.trim(), draft.when.trim()].filter(Boolean).join('. '), LETTERS.where, 2);
  const top = PHOTO.y + PHOTO.height;
  // The words share the room between the photo and the number, whatever was written.
  const looksAt = top + (name ? 142 : 66);
  const placeAt = looksAt + looks.length * LINE + (looks.length ? 10 : 0);
  return (
    <Svg ref={drawing} width={width} height={(width * SHEET.height) / SHEET.width} viewBox={`0 0 ${SHEET.width} ${SHEET.height}`}>
      <Defs><LinearGradient id="stamp" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#F3DDAE" /><Stop offset="1" stopColor="#C9A057" /></LinearGradient></Defs>
      <Rect width={SHEET.width} height={SHEET.height} fill="#F7F2E6" />
      <Rect width={SHEET.width} height={PHOTO.y} fill="#14110A" />
      <SvgText x={540} y={138} fontSize={124} fontFamily="serif" fontWeight="bold" fill="#F7F2E6" textAnchor="middle">{W.heads[draft.kind]}</SvgText>
      {draft.photo ? <SvgImage href={{ uri: draft.photo.uri }} x={0} y={PHOTO.y} width={SHEET.width} height={PHOTO.height} preserveAspectRatio="xMidYMid slice" /> : null}
      {draft.kind === 'lost' && draft.reward.trim() ? (
        <>
          <Rect x={0} y={top - 92} width={SHEET.width} height={92} fill="url(#stamp)" />
          <SvgText x={540} y={top - 28} fontSize={56} fontFamily="sans-serif" fontWeight="bold" fill="#1A1206" textAnchor="middle">{W.rewardShow(draft.reward.trim())}</SvgText>
        </>
      ) : null}
      {name ? <SvgText x={540} y={top + 90} fontSize={94} fontFamily="serif" fill="#14110A" textAnchor="middle">{name}</SvgText> : null}
      {looks.map((line, index) => <SvgText key={line} x={540} y={looksAt + index * LINE} fontSize={41} fontFamily="sans-serif" fill="#3A3324" textAnchor="middle">{line}</SvgText>)}
      {place.map((line, index) => <SvgText key={line} x={540} y={placeAt + index * LINE} fontSize={43} fontFamily="sans-serif" fontWeight="bold" fill="#14110A" textAnchor="middle">{line}</SvgText>)}
      <Rect y={1158} width={SHEET.width} height={192} fill="#14110A" />
      <SvgText x={540} y={1206} fontSize={34} fontFamily="sans-serif" fill="#DDBB79" textAnchor="middle">{W.call}</SvgText>
      <SvgText x={540} y={1304} fontSize={102} fontFamily="sans-serif" fontWeight="bold" fill="#F7F2E6" textAnchor="middle">{draft.phone.trim() || '— — —'}</SvgText>
    </Svg>
  );
}

const styles = StyleSheet.create({ sheet: { alignSelf: 'center', borderRadius: 4, overflow: 'hidden', boxShadow: '0 24px 36px rgba(0,0,0,0.6)', marginVertical: 6 } });
