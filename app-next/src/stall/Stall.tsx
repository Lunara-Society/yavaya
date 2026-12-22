import { useRef, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { useAuth } from '../../../mobile/src/business/auth';
import { Icon } from '../hub/icons';
import { Gold, Heading, Note, Quiet, Room, Waiting, styles as kit } from '../hub/kit';
import { ink, words } from '../hub/material';
import { whatsapp } from '../hub/outside';
import { sharePdf } from '../hub/paper';
import { sharePicture } from '../hub/picture';
import { qrPath } from '../hub/qrCode';
import { Qr } from '../hub/Qr';
import type { ToolProps } from '../hub/registry';
import { Report } from '../hub/Report';
import { useServer } from '../hub/server';
import { SignedIn } from '../hub/SignIn';
import { TiltCard } from '../hub/TiltCard';
import { driver } from '../roxi/driver';
import { H } from '../words/hubs';
import { STALL as W } from '../words/shared';
import { posterHtml, type StallData } from './stallFacts';

/** "Mi puesto": the seller's card with its code, to show, send or tape to the table, and what they sell. */
const month = (iso: string) => new Date(iso).toLocaleDateString('es', { month: 'long', year: 'numeric' });

export function Stall({ with: id, onBack }: ToolProps) {
  const auth = useAuth();
  const signed = auth.status === 'signed_in';
  const { data, message, loading } = useServer<StallData>(id ? `/stall?id=${encodeURIComponent(id)}` : signed ? '/stall' : null);
  if (!id && !signed) return <Room title={W.title} line={W.line} onBack={onBack}><SignedIn>{null}</SignedIn></Room>;
  if (!data) return <Room title={id ? W.other : W.title} onBack={onBack}>{loading ? <Waiting /> : <Note tone="warn">{message ?? H.failed}</Note>}</Room>;
  return <StallView stall={data} onBack={onBack} />;
}

function StallView({ stall, onBack }: { stall: StallData; onBack: () => void }) {
  const { width } = useWindowDimensions();
  const picture = useRef<Svg>(null);
  const [problem, setProblem] = useState(false);
  const [reporting, setReporting] = useState(false);
  const send = async (work: Promise<boolean>) => setProblem(!(await work));
  return (
    <Room title={stall.own ? W.title : W.other} line={stall.own ? W.line : undefined} onBack={onBack}
      footer={stall.own ? <Gold label={W.share} icon="share" onPress={() => void whatsapp(W.words(stall.name, stall.url))} /> : undefined}>
      <TiltCard style={styles.card}>
        <Text style={[words.title, styles.center]}>{stall.name}</Text>
        {stall.founder.map((item) => <Text key={item.town} style={[words.label, styles.center, { color: ink.gold }]}>{W.founder(item.town, item.number)}</Text>)}
        <View style={styles.code}><Qr text={stall.url} side={Math.min(width - 130, 250)} label={W.code} /></View>
        <Text style={[words.label, styles.center]}>{W.code}</Text>
      </TiltCard>
      <Text style={[words.soft, styles.center]}>{[stall.deals.done ? W.deals(stall.deals.done) : W.noDeals, W.since(month(stall.since)), stall.phoneVerified ? W.phoneVerified : W.phoneNot].join(' · ')}</Text>
      {stall.own ? (
        <View style={kit.pair}>
          <View style={kit.grow}><Quiet label={W.print} icon="page" onPress={() => void send(sharePdf(posterHtml(stall, { top: W.posterTop, foot: W.posterFoot }), W.print))} /></View>
          <View style={kit.grow}><Quiet label={W.image} icon="camera" onPress={() => void send(sharePicture(picture, 'mi-puesto', W.title, 1080, 1350))} /></View>
        </View>
      ) : null}
      {problem ? <Note tone="warn">{H.failed}</Note> : null}
      <Heading>{W.items}</Heading>
      {stall.items.length === 0 ? <Note>{W.none}</Note> : null}
      <View style={styles.grid}>
        {stall.items.map((item) => (
          <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={`${item.title}. ${item.price}`} onPress={() => driver.show({ kind: 'listing', id: item.id })} style={({ pressed }) => [styles.item, pressed && styles.down]}>
            {item.image ? <Image source={{ uri: item.image }} style={styles.photo} accessibilityIgnoresInvertColors /> : <View style={[styles.photo, styles.empty]}><Icon name="tag" size={30} /></View>}
            <Text style={[words.body, { color: ink.gold }]}>{item.price}{item.reserved ? ` · ${W.reserved}` : ''}</Text>
            <Text style={words.label} numberOfLines={2}>{item.title}</Text>
          </Pressable>
        ))}
      </View>
      {stall.own ? <Quiet label={W.sell} icon="plus" onPress={() => driver.show({ kind: 'sell', fields: {} })} /> : <Quiet label={W.report} icon="flag" onPress={() => setReporting(true)} />}
      {reporting ? <Report kind="member" id={stall.yayId} yayId={stall.yayId} onClose={(blocked) => { setReporting(false); if (blocked) onBack(); }} /> : null}
      <View style={styles.offstage} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"><StallPicture ref={picture} stall={stall} /></View>
    </Room>
  );
}

/** The card as a picture for a status: four by five, the shape WhatsApp and Instagram show whole. */
const LONG_NAME = 16;
function StallPicture({ ref, stall }: { ref: React.Ref<Svg>; stall: StallData }) {
  const { size, path } = qrPath(stall.url);
  const scale = 620 / size;
  return (
    <Svg ref={ref} width={1080 / 3} height={1350 / 3} viewBox="0 0 1080 1350">
      <Defs>
        <LinearGradient id="slab" x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor="#232833" /><Stop offset="0.35" stopColor="#12161F" /><Stop offset="1" stopColor="#090B10" /></LinearGradient>
        <LinearGradient id="edge" x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor="#F3DDAE" /><Stop offset="0.5" stopColor="#8A6A33" /><Stop offset="1" stopColor="#D9B876" /></LinearGradient>
      </Defs>
      <Rect width={1080} height={1350} fill="url(#slab)" />
      <Rect x={44} y={44} width={992} height={1262} rx={54} fill="none" stroke="url(#edge)" strokeWidth={3} />
      <SvgText x={540} y={176} fontSize={44} fontFamily="serif" fill="#DDBB79" textAnchor="middle">{W.posterTop}</SvgText>
      <SvgText x={540} y={282} fontSize={stall.name.length > LONG_NAME ? 66 : 92} fontFamily="serif" fill="#F5E4C1" textAnchor="middle">{stall.name}</SvgText>
      <Rect x={180} y={350} width={720} height={720} rx={48} fill="#F7F2E6" />
      <Path d={path} fill="#15110A" transform={`translate(230 400) scale(${scale})`} />
      <SvgText x={540} y={1150} fontSize={36} fontFamily="sans-serif" fill="#E2E7F2" textAnchor="middle">{W.posterFoot}</SvgText>
      <SvgText x={540} y={1236} fontSize={44} fontFamily="serif" letterSpacing={12} fill="#DDBB79" textAnchor="middle">YAVAYA</SvgText>
    </Svg>
  );
}

const styles = StyleSheet.create({
  card: { alignItems: 'center', gap: 10, paddingVertical: 26 },
  center: { textAlign: 'center' },
  code: { paddingVertical: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  item: { width: '48%', gap: 4, paddingBottom: 8 },
  down: { opacity: 0.8 },
  photo: { width: '100%', aspectRatio: 1, borderRadius: 18, backgroundColor: '#11151D' },
  empty: { alignItems: 'center', justifyContent: 'center' },
  // Drawn, so it can be saved, but outside what is seen.
  offstage: { position: 'absolute', left: -4000, top: 0 },
});
