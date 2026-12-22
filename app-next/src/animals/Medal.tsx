import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { PanResponder, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, Ellipse, G, Image as SvgImage, LinearGradient, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { failed } from '../alerts/health';
import { createMedalScene } from '../engine/medalScene';
import { Stage3D } from '../engine/Stage3D';
import { tap, useStill } from '../hub/feel';
import { pictureOf } from '../hub/picture';
import { useScene } from '../hub/useScene';
import { MARKS, PET as W } from '../words/pets';

/** The medal as a thing to touch: written on as the name is typed, turned with a finger, tipped with the phone. */
const SIDE = 512;
/** The picture is made at twice this size, so that the letters' edges stay clean close up; what is on the screen, unseen, is tiny. */
const FINE = 2;
const TINY = 32;
const WRITE_PAUSE_MS = 420;
const TALL = 300;
/** A finger across this part of the medal's window turns it half round. */
const HALF_TURN_DP = 190;
const STARTS_AT = 6;
const PER_SECOND = 1000;

/** The paw, around its own middle: one pad and four toes. */
const PAW = [[0, 34, 40, 32], [-44, -4, 15, 21], [-16, -30, 15, 21], [16, -30, 15, 21], [44, -4, 15, 21]] as const;
export const Paw = ({ x, y, size = 1, fill }: { x: number; y: number; size?: number; fill: string }) => (
  <G x={x} y={y} scale={size}>{PAW.map(([cx, cy, rx, ry]) => <Ellipse key={cx} cx={cx} cy={cy} rx={rx} ry={ry} fill={fill} />)}</G>
);

/** As large as fits: a serif capital takes about this part of its height. */
const WIDE = 0.76;
const fit = (text: string, room: number, most: number) => Math.min(most, room / Math.max(1, text.length * WIDE));
const DIGIT = 0.6;

/** What the medal says, white on black, both sides next to each other. It is never seen: the 3D scene reads it. */
function Marks({ drawing, name, phone, pictured }: { drawing: RefObject<Svg | null>; name: string; phone: string; pictured: boolean }) {
  const said = name.trim().toUpperCase();
  return (
    <View pointerEvents="none" style={styles.unseen}>
      <Svg ref={drawing} width={TINY * 2} height={TINY} viewBox={`0 0 ${SIDE * 2} ${SIDE}`}>
        <Rect width={SIDE * 2} height={SIDE} fill="#000" />
        {pictured ? null : <Paw x={256} y={said ? 150 : 236} size={said ? 1 : 1.5} fill="#fff" />}
        <SvgText x={256} y={pictured ? 412 : 318} fontFamily="serif" fontWeight="bold" fontSize={pictured ? fit(said, 300, 72) : fit(said, 380, 116)} fill="#fff" textAnchor="middle">{said}</SvgText>
        {phone.trim() ? (
          <>
            <SvgText x={768} y={188} fontFamily="serif" fontWeight="bold" fontSize={28} fill="#fff" textAnchor="middle">{MARKS.found}</SvgText>
            <SvgText x={768} y={284} fontFamily="sans-serif" fontWeight="bold" fontSize={Math.min(76, 384 / (phone.trim().length * DIGIT))} fill="#fff" textAnchor="middle">{phone.trim()}</SvgText>
            <SvgText x={768} y={352} fontFamily="serif" fontWeight="bold" fontSize={28} fill="#fff" textAnchor="middle">{MARKS.call}</SvgText>
          </>
        ) : <Paw x={768} y={236} size={1.5} fill="#fff" />}
      </Svg>
    </View>
  );
}

type Shown = { name: string; phone: string; face: string | null };
const GOLD = ['#F8E8BF', '#C2954A', '#8A6228', '#E8C98A'] as const;

/** The same medal without 3D: for a phone that cannot draw it, for the card that is sent and for the collar's tag. */
export function FlatMedal({ name, face, size, x = 0, y = 0 }: { name: string; face: string | null; size: number; x?: number; y?: number }) {
  const said = name.trim().toUpperCase();
  return (
    <G x={x} y={y} scale={size / SIDE}>
      <Defs>
        <LinearGradient id="medal-rim" x1="0" y1="0" x2="1" y2="1">{GOLD.map((colour, i) => <Stop key={colour} offset={i / (GOLD.length - 1)} stopColor={colour} />)}</LinearGradient>
        <LinearGradient id="medal-night" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#1C2436" /><Stop offset="1" stopColor="#0A0D16" /></LinearGradient>
        <LinearGradient id="medal-foot" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#0A0D16" stopOpacity="0" /><Stop offset="1" stopColor="#0A0D16" stopOpacity="0.92" /></LinearGradient>
        <ClipPath id="medal-inside"><Circle cx={256} cy={256} r={214} /></ClipPath>
      </Defs>
      <Circle cx={256} cy={256} r={250} fill="url(#medal-rim)" />
      <Circle cx={256} cy={256} r={220} fill="#3B2A10" />
      <Circle cx={256} cy={256} r={214} fill="url(#medal-night)" />
      {face ? <SvgImage href={{ uri: face }} x={42} y={42} width={428} height={428} preserveAspectRatio="xMidYMid slice" clipPath="url(#medal-inside)" /> : <Paw x={256} y={said ? 160 : 240} size={said ? 1 : 1.5} fill="#E2BF7C" />}
      {face ? <Rect x={42} y={300} width={428} height={170} fill="url(#medal-foot)" clipPath="url(#medal-inside)" /> : null}
      <SvgText x={256} y={face ? 418 : 330} fontFamily="serif" fontWeight="bold" fontSize={face ? fit(said, 300, 72) : fit(said, 380, 116)} fill="#F5E4C1" textAnchor="middle">{said}</SvgText>
    </G>
  );
}

export function Medal({ name, phone, face }: Shown) {
  const still = useStill();
  const [side, setSide] = useState<'name' | 'phone'>('name');
  const [marks, setMarks] = useState<{ localUri: string } | null>(null);
  const portrait = useMemo(() => (face ? { localUri: face } : null), [face]);
  const drawing = useRef<Svg | null>(null);
  const pictured = Boolean(face);
  useEffect(() => {
    let alive = true;
    const write = async () => {
      const uri = await pictureOf(drawing, 'medalla', SIDE * 2 * FINE, SIDE * FINE);
      if (alive && uri) setMarks({ localUri: uri });
    };
    // Once per pause in the typing: each time the letters rise again out of the enamel.
    const timer = setTimeout(() => void write(), WRITE_PAUSE_MS);
    return () => { alive = false; clearTimeout(timer); };
  }, [name, phone, pictured]);
  const { scene, make, stir } = useScene(createMedalScene, (stage) => { stage.portray(portrait); if (marks) stage.engrave(marks); stage.show(side); }, [portrait, marks, side]);

  const turned = useRef(0);
  const [hand] = useState(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, { dx, dy }) => Math.abs(dx) > STARTS_AT && Math.abs(dx) > Math.abs(dy),
    onPanResponderGrant: () => { tap(); turned.current = scene.current?.at() ?? 0; },
    onPanResponderMove: (_, { dx }) => scene.current?.hold(turned.current + dx / HALF_TURN_DP),
    onPanResponderRelease: (_, { vx }) => { const now = scene.current?.release((vx * PER_SECOND) / HALF_TURN_DP); if (now) setSide(now); },
    onPanResponderTerminate: () => { const now = scene.current?.release(0); if (now) setSide(now); },
    onPanResponderTerminationRequest: () => false,
  }));
  return (
    <View style={styles.window} {...hand.panHandlers}>
      <Pressable accessibilityRole="imagebutton" accessibilityLabel={name.trim() ? W.medal(name.trim()) : W.blank} onPress={() => { tap(); setSide((now) => (now === 'name' ? 'phone' : 'name')); }} style={StyleSheet.absoluteFill}>
        <Stage3D make={make} scene={scene} active still={still} stir={stir} onFail={(error) => failed(error, 'medal')} style={StyleSheet.absoluteFill}
          fallback={<View style={styles.flat}><Svg width={250} height={250} viewBox={`0 0 ${SIDE} ${SIDE}`}><FlatMedal name={name} face={face} size={SIDE} /></Svg></View>} />
      </Pressable>
      <Marks drawing={drawing} name={name} phone={phone} pictured={pictured} />
    </View>
  );
}

const styles = StyleSheet.create({
  window: { height: TALL, borderRadius: 22, overflow: 'hidden', backgroundColor: '#0B0D12' },
  unseen: { position: 'absolute', left: 0, top: 0, width: TINY * 2, height: TINY, opacity: 0 },
  flat: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
