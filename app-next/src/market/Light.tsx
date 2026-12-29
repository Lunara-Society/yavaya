import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PortalFilm } from './PortalFilm';
import { filmOf, playable } from '../films/library';
import { isWorld, wrapFrame } from './aurora';
import { WorldModel } from './World';
import { signature } from './continuity';
import { CLIP_ASPECT } from '../design/tokens';
import { Animated, Easing, Image, PanResponder, StyleSheet, View } from 'react-native';

import { showcases } from './showcase';
import { LivingLight } from './PalmEffects';
import { anticipationMs } from './gesture';
const star = require('../../assets/districts/nexus/star.png');

const frames = Array.from({ length: 16 }, (_, i) => i);
const steps = frames.flatMap(i => i === 15 ? [15] : [i, i + .99999]);
export const colors = [
  '#77E9EB', '#FFD286', '#FF8164', '#9CE1FF', '#FFD394', '#F8BC61', '#99F2E6', '#FFE9AE',
  '#F9A5FF', '#FFCC98', '#82F4F2', '#DFE4FF', '#93D9FD', '#BEE986', '#F8B782', '#A6D8FF',
];

export const sanctuaryCover = require('../../assets/districts/santuario-cover.jpg');
export const courier = require('../../assets/districts/yavayago.jpg');
type ModelProps = { id: number; size: number; live?: boolean; interactive?: boolean; palm?: boolean };

export function Miniature(props: ModelProps) {
  // The approved rider portrait is the cover. Keep the transparent 16-angle
  // motorcycle on the hand so the studio floor never covers Roxi's fingers.
  if (showcases[props.id].key === 'yavayago' && !props.palm && !props.interactive) {
    return <Image source={courier} resizeMode="contain" fadeDuration={0}
      style={{width: props.size, height: props.size}} />;
  }
  const key=showcases[props.id].key;
  if (key === 'santuario') {
    return <View pointerEvents="none" style={{width:props.size,height:props.size,alignItems:'center'}}>
      <View style={{height:props.size,width:props.size*9/16,overflow:'hidden',borderRadius:props.size*.043}}>
        <Image source={sanctuaryCover} resizeMode="contain" fadeDuration={0} style={{width:'100%',height:'100%'}}/>
        {props.live && props.palm && <PalmFilm id={props.id}/>}
      </View>
    </View>;
  }
  if ((props.palm || props.interactive) && isWorld(key)) {
    return <WorldModel key={key} name={key} size={props.size} live={!!props.live}
      interactive={props.interactive} fallback={<Turntable {...props}/>} />;
  }
  return <Turntable {...props} />;
}

// Mount a muted preview only while the chosen district is actually on
// Roxi's palm. Its press target and the whole district strip remain unchanged.
function PalmFilm({id}: {id:number}) {
  const [ready,show] = useState(false);
  const [failed,stop] = useState(false);
  const source = useMemo(() => playable(filmOf(showcases[id])), [id]);
  const present = useCallback(() => show(true), []);
  const fallback = useCallback(() => stop(true), []);
  if (failed) return null;
  return <View style={[StyleSheet.absoluteFill, {opacity:ready ? 1 : 0}]} collapsable={false}>
    <PortalFilm asset={source} ready={present} failed={fallback}/>
  </View>;
}

function Turntable({ id, size, live = false, interactive = false, palm = false }: ModelProps) {
  const animated = live && id < showcases.length;
  const district = showcases[id].key;
  const shine = palm && animated && !interactive &&
    ['mercado','yavayago','salud','campo','hogar'].includes(district);
  const still = showcases[id].key === 'yavayago' ? 8 : [8, 7, 4][id] ?? 7;
  const index = useRef(new Animated.Value(still)).current;
  const touch = useMemo(() => {
    let first = still;
    return PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 4 && Math.abs(g.dx)>Math.abs(g.dy),
      onPanResponderGrant: () => index.stopAnimation(value => { first = value; }),
      onPanResponderMove: (_, g) => index.setValue(palm ? wrapFrame(first + g.dx * 16 / size,16) : Math.max(0, Math.min(15, first + g.dx * 28 / size))),
    });
  }, [index, size, still, palm]);
  useEffect(() => {
    if (!animated) { index.setValue(still); return; }
    index.setValue(0);
    const duration = [1480, 2400, 1350][id] ?? 1710 + (id * 197) % 590;
    const to = (toValue: number) => Animated.timing(index, {
      toValue, duration, easing: Easing.inOut(Easing.sin), isInteraction: false, useNativeDriver: true,
    });
    const loop = Animated.loop(Animated.sequence([to(15), to(0)]));
    loop.start();
    return () => loop.stop();
  }, [animated, id, index, still]);
  const shift = (col: boolean) => index.interpolate({
    inputRange: steps,
    outputRange: steps.map(n => -size * (col ? Math.floor(n) % 4 : Math.floor(n / 4))),
    extrapolate: 'clamp',
  });
  return (
    <View pointerEvents={interactive ? 'auto' : 'none'} {...(interactive ? touch.panHandlers : {})} style={{ overflow: 'hidden', width: size, height: size }}>
      <Animated.Image source={showcases[id].icon()} resizeMode="stretch" fadeDuration={0}
        style={{ width: size * 4, height: size * 4, transform: [
          { translateX: shift(true) }, { translateY: shift(false) },
        ] }} />
      {shine && <LivingLight angle={index} district={district} size={size} />}
    </View>
  );
}

export type Flight = { origin: number | null; pick: number; id: number; ms: number; seq: number; point: { x: number; y: number } };

/** Coloured contact under the miniature follows the wrist, including during the quiet holds. */
export function PalmLight({ id, size, gold = false }: { id: number; size: number; gold?: boolean }) {
  const tintColor = gold ? '#FFD489' : colors[id];
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Image source={star} fadeDuration={0} style={{
        position: 'absolute', width: size * 1.55, height: size * 1.55,
        left: -size * .275, top: -size * .275, opacity: .28, tintColor,
      }} />
      <Image source={star} fadeDuration={0} resizeMode="stretch" style={{
        position: 'absolute', width: size, height: size * .18,
        top: size * .94, opacity: .71, tintColor,
      }} />
    </View>
  );
}
export type Bounds = { width: number; height: number };
/** The flight starts on the physical cell under the finger, including after wrapping. */
function stream(width: number, height: number, plate: number, { origin, id, point }: Flight, offset: number) {
  const x0 = origin === null ? 52 : width * origin;
  const x1 = offset + width / 2 + plate * (point.x - .5);
  const y1 = height / 2 + plate * (point.y - .5) / CLIP_ASPECT;
  const y0 = height + (origin === null ? 21 : 73);
  const {arc: bow, rise} = signature(id);
  return Array.from({ length: 25 }, (_, n) => {
    const p = n / 24, t = 1 - p, f = 3 * p * t;
    return {
      x: x0 * t ** 3 + (x0 + 5) * t * f + (x1 + plate * bow) * p * f + x1 * p ** 3,
      y: y0 * t ** 3 + (y0 - plate * rise) * t * f + (y1 + 50) * p * f + y1 * p ** 3,
    };
  });
}

/** Drive the ribbons and the leading highlight on the UI thread, including on a busy JS frame. */
export const Light = memo(function Light({ flight, bounds, plate, offset = 0 }: { flight: Flight; bounds: Bounds; plate: number; offset?: number }) {
  const progress = useRef(new Animated.Value(0)).current;
  const lead = anticipationMs(flight.ms);
  useEffect(() => {
    const run = Animated.timing(progress, {
      toValue: 1, duration: flight.ms - lead + 110, delay: lead, easing: Easing.linear, useNativeDriver: true,
    });
    run.start();
    return () => run.stop();
  }, [flight, progress, lead]);
  const points = useMemo(() => stream(bounds.width, bounds.height, plate, flight, offset),
    [bounds.width, bounds.height, plate, flight, offset]);
  const arrival = (flight.ms - lead) / (flight.ms - lead + 110);
  const tone = colors[flight.id] ?? '#FFD994';
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {Array.from({ length: 29 }, (_, i) => {
        const radius = i === 0 ? 43 : i < 4 ? 12 - i : 1.4 + (i % 4) * .86;
        const delay = (i / 30) * (1 - arrival);
        const inputRange = points.map((_, k) => delay + arrival * k / 24);
        const coordinate = (key: 'x' | 'y') => progress.interpolate({
          inputRange,
          outputRange: points.map((p, k) => p[key] - radius +
            (i > 4 ? Math.sin(k / 24 * Math.PI) * Math.sin(i * 37 + k * (.29 + (flight.id % 5) * .045)) * Math.min(15, i * .82) : 0)),
          extrapolate: 'clamp',
        });
        return (
          <Animated.View key={i} style={{
            position: 'absolute', width: radius * 2, height: radius * 2,
            opacity: progress.interpolate({ inputRange: [delay, delay + .07, arrival + delay * .55, 1],
              outputRange: [0, 1 - i / 33, 1 - i / 34, 0], extrapolate: 'clamp' }),
            transform: [{ translateX: coordinate('x') }, { translateY: coordinate('y') }],
            borderRadius: radius, backgroundColor: i < 4 ? 'transparent' : i % 2 ? tone : '#FFE7A7',
          }}>
            {i < 4 && <Image source={star} fadeDuration={0} style={{ width: 2 * radius, height: 2 * radius, tintColor: i === 0 ? tone : undefined }} />}
          </Animated.View>
        );
      })}
    </View>
  );
});
