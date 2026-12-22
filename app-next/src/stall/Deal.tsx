import { CameraView, useCameraPermissions } from 'expo-camera';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useAuth } from '../../../mobile/src/business/auth';
import { count } from '../alerts/health';
import { done, press, tap, useStill, wrong } from '../hub/feel';
import { Gold, Heading, Note, Quiet, Room, Slab, Waiting, styles as kit } from '../hub/kit';
import { ink, words } from '../hub/material';
import { Qr } from '../hub/Qr';
import type { ToolProps } from '../hub/registry';
import { ask, useServer } from '../hub/server';
import { SignedIn } from '../hub/SignIn';
import { driver } from '../roxi/driver';
import { H } from '../words/hubs';
import { DEAL as W, STALL } from '../words/shared';
import { dealToken, type StallData, type StallItem } from './stallFacts';

/**
 * "Trato hecho": two people who met prove it, one showing a code and the other reading it. Only
 * these count as real deals, and only their two sides can say how it went.
 */
type Waits = { id: string; title: string; other: string; otherYayId: string; role: string };
type Deals = { count: { done: number; good: number }; waiting: Waits[] };
type Opened = { token: string; expiresAt: string; title: string; url: string };

const WATCH_MS = 3000;
const MINUTE_MS = 60_000;

export function Deal({ with: token, onBack }: ToolProps) {
  const auth = useAuth();
  const signed = auth.status === 'signed_in';
  const deals = useServer<Deals>(signed ? '/deals' : null);
  const [page, setPage] = useState<'start' | 'choose' | 'scan'>('start');
  const [code, setCode] = useState<Opened | null>(null);
  const [closed, setClosed] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const used = useRef(false);

  const finish = useCallback((title: string) => { done(); count('deal.done'); setClosed(title); setCode(null); setPage('start'); deals.reload(); }, [deals]);
  const close = useCallback(async (secret: string) => {
    const reply = await ask<{ deal: { title: string } }>('/deals', { action: 'close', token: secret });
    if (reply.ok) return finish(reply.data.deal.title);
    wrong();
    setPage('start');
    setProblem(reply.message);
  }, [finish]);
  // Opened from the link in a code: the deal closes as soon as the member is in.
  useEffect(() => { if (token && signed && !used.current) { used.current = true; void close(token); } }, [close, signed, token]);

  const show = async (item: StallItem) => {
    const reply = await ask<Opened>('/deals', { action: 'open', listingId: item.id });
    if (!reply.ok) return setProblem(reply.message);
    press();
    setCode(reply.data);
    setPage('start');
  };
  if (page === 'scan') return <Scan onBack={() => setPage('start')} onRead={(secret) => void close(secret)} />;
  if (code) return <Showing code={code} doneBefore={deals.data?.count.done ?? 0} onBack={() => setCode(null)} onDone={() => finish(code.title)} />;
  if (page === 'choose') return <Choose onBack={() => setPage('start')} onPick={(item) => void show(item)} problem={problem} />;
  return (
    <Room title={W.title} line={W.line} onBack={onBack}>
      {closed ? <Stamp title={closed} /> : null}
      {problem ? <Note tone="warn">{problem}</Note> : null}
      <SignedIn>
        <Slab label={W.show} onPress={() => { setProblem(null); setPage('choose'); }}><Text style={words.heading}>{W.show}</Text><Text style={words.soft}>{W.showHint}</Text></Slab>
        <Slab label={W.scan} onPress={() => { setProblem(null); setPage('scan'); }}><Text style={words.heading}>{W.scan}</Text><Text style={words.soft}>{W.scanHint}</Text></Slab>
        {deals.data ? <Text style={words.soft}>{W.count(deals.data.count.done)}</Text> : null}
        {deals.data?.waiting.map((item) => <Rate key={item.id} item={item} onRated={deals.reload} />)}
      </SignedIn>
    </Room>
  );
}

function Rate({ item, onRated }: { item: Waits; onRated: () => void }) {
  const [said, setSaid] = useState(false);
  const say = async (good: boolean) => { tap(); const reply = await ask('/deals', { action: 'rate', dealId: item.id, good }); if (reply.ok) { setSaid(true); onRated(); } };
  if (said) return <Note>{W.rated}</Note>;
  return (
    <Slab>
      <Text style={words.heading}>{W.how(item.other)}</Text>
      <Text style={words.label}>{item.title}</Text>
      <View style={kit.pair}>
        <View style={kit.grow}><Quiet label={W.bad} onPress={() => void say(false)} /></View>
        <View style={kit.grow}><Quiet label={W.good} icon="check" onPress={() => void say(true)} /></View>
      </View>
    </Slab>
  );
}

function Choose({ onBack, onPick, problem }: { onBack: () => void; onPick: (item: StallItem) => void; problem: string | null }) {
  const { data, loading } = useServer<StallData>('/stall');
  return (
    <Room title={W.which} onBack={onBack}>
      {problem ? <Note tone="warn">{problem}</Note> : null}
      {loading && !data ? <Waiting /> : null}
      {data && data.items.length === 0 ? <><Note>{W.noItems}</Note><Quiet label={STALL.sell} icon="plus" onPress={() => driver.show({ kind: 'sell', fields: {} })} /></> : null}
      {data?.items.map((item) => (
        <Slab key={item.id} label={`${item.title}. ${item.price}`} onPress={() => onPick(item)} style={styles.item}>
          {item.image ? <Image source={{ uri: item.image }} style={styles.photo} accessibilityIgnoresInvertColors /> : null}
          <View style={kit.grow}><Text style={words.body} numberOfLines={2}>{item.title}</Text><Text style={[words.label, { color: ink.gold }]}>{item.price}</Text></View>
        </Slab>
      ))}
    </Room>
  );
}

/** The seller's side: the code, how long it lasts, and the moment the other phone reads it. */
function Showing({ code, doneBefore, onBack, onDone }: { code: Opened; doneBefore: number; onBack: () => void; onDone: () => void }) {
  const { width } = useWindowDimensions();
  const [now, setNow] = useState(Date.now());
  const { data } = useServer<Deals>('/deals', WATCH_MS);
  const finished = useRef(false);
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), WATCH_MS); return () => clearInterval(timer); }, []);
  useEffect(() => {
    if (finished.current || (data?.count.done ?? 0) <= doneBefore) return;
    finished.current = true;
    onDone();
  }, [data, doneBefore, onDone]);
  const left = Math.ceil((new Date(code.expiresAt).getTime() - now) / MINUTE_MS);
  return (
    <Room title={code.title} onBack={onBack}>
      <View style={styles.center}>
        {left > 0 ? <Qr text={code.url} side={Math.min(width - 60, 320)} label={W.show} /> : <Note tone="warn">{W.expired}</Note>}
        <Text style={words.soft}>{left > 0 ? W.lasts(left) : ''}</Text>
      </View>
      <Note>{W.showing}</Note>
      {left > 0 ? null : <Gold label={W.again} onPress={onBack} />}
    </Room>
  );
}

/** The buyer's side: the camera, and only our own codes answer. */
function Scan({ onBack, onRead }: { onBack: () => void; onRead: (token: string) => void }) {
  const [permission, request] = useCameraPermissions();
  const [torch, setTorch] = useState(false);
  const read = useRef(false);
  useEffect(() => { if (permission && !permission.granted && permission.canAskAgain) void request(); }, [permission, request]);
  return (
    <Room title={W.scan} line={W.point} onBack={onBack}>
      {permission && !permission.granted ? <Note tone="warn">{W.denied}</Note> : null}
      {permission?.granted ? (
        <View style={styles.window}>
          <CameraView style={StyleSheet.absoluteFill} facing="back" enableTorch={torch} barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
            onBarcodeScanned={({ data }) => {
              const token = dealToken(data);
              if (!token || read.current) return;
              read.current = true;
              press();
              onRead(token);
            }} />
          {CORNERS.map((corner) => <View key={corner.key} pointerEvents="none" style={[styles.corner, corner.style]} />)}
        </View>
      ) : null}
      <Quiet label={W.torch} icon="bolt" onPress={() => setTorch((on) => !on)} />
    </Room>
  );
}

/** A seal pressed onto the slab, once. */
function Stamp({ title }: { title: string }) {
  const still = useStill();
  const at = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.timing(at, { toValue: 1, duration: still ? 0 : 420, easing: Easing.bezier(0.2, 1.3, 0.4, 1), useNativeDriver: true }).start(); }, [at, still]);
  return (
    <Pressable accessibilityRole="text" accessibilityLiveRegion="polite" style={styles.stampBed}>
      <Animated.View style={[styles.stamp, { opacity: at.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 1, 1] }), transform: [{ rotate: '-4deg' }, { scale: at.interpolate({ inputRange: [0, 1], outputRange: [1.7, 1] }) }] }]}>
        <Text style={styles.stampText}>{W.title}</Text>
      </Animated.View>
      <Heading>{W.closed(title)}</Heading>
      <Text style={words.soft}>{W.closedLine}</Text>
    </Pressable>
  );
}

const ARM = 44;
const corner = (style: object) => ({ key: JSON.stringify(style), style });
const CORNERS = [
  corner({ top: 26, left: 26, borderTopWidth: 4, borderLeftWidth: 4, borderTopLeftRadius: 16 }),
  corner({ top: 26, right: 26, borderTopWidth: 4, borderRightWidth: 4, borderTopRightRadius: 16 }),
  corner({ bottom: 26, left: 26, borderBottomWidth: 4, borderLeftWidth: 4, borderBottomLeftRadius: 16 }),
  corner({ bottom: 26, right: 26, borderBottomWidth: 4, borderRightWidth: 4, borderBottomRightRadius: 16 }),
];

const styles = StyleSheet.create({
  item: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12 },
  photo: { width: 66, height: 66, borderRadius: 14, backgroundColor: '#11151D' },
  center: { alignItems: 'center', gap: 16, paddingVertical: 12 },
  window: { height: 380, borderRadius: 26, overflow: 'hidden', backgroundColor: '#07090D' },
  corner: { position: 'absolute', width: ARM, height: ARM, borderColor: ink.gold },
  stampBed: { alignItems: 'center', gap: 6, paddingVertical: 18 },
  stamp: { borderWidth: 4, borderColor: ink.gold, borderRadius: 14, paddingVertical: 10, paddingHorizontal: 24 },
  stampText: { fontFamily: 'serif', fontSize: 34, lineHeight: 42, color: ink.gold, letterSpacing: 1 },
});
