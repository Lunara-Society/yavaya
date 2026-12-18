import { memo, useEffect, useMemo, useRef } from 'react';
import { signature } from './continuity';
import { CLIP_ASPECT } from '../design/tokens';
import { Animated, Easing, Image, PanResponder, StyleSheet, View } from 'react-native';

const illustrations = [
  require('../../assets/districts/nexus/mercado.png'),
  require('../../assets/districts/nexus/santuario.png'),
  require('../../assets/districts/nexus/movilidad.png'),
  require('../../assets/districts/nexus/servicios.png'),
  require('../../assets/districts/nexus/trabajo.png'),
  require('../../assets/districts/nexus/yavayago.png'),
  require('../../assets/districts/nexus/comunidad.png'),
  require('../../assets/districts/nexus/animales.png'),
  require('../../assets/districts/nexus/violeta.png'),
  require('../../assets/districts/nexus/hogar.png'),
  require('../../assets/districts/nexus/salud.png'),
  require('../../assets/districts/nexus/aprender.png'),
  require('../../assets/districts/nexus/negocios.png'),
  require('../../assets/districts/nexus/campo.png'),
  require('../../assets/districts/nexus/barrio.png'),
  require('../../assets/districts/nexus/diaspora.png'),
];
const star = require('../../assets/districts/nexus/star.png');

const frames = Array.from({ length: 16 }, (_, i) => i);
const steps = frames.flatMap(i => i === 15 ? [15] : [i, i + .999]);
export const colors = [
  '#77E9EB', '#FFD286', '#FF8164', '#9CE1FF', '#FFD394', '#5CFCE3', '#99F2E6', '#FFE9AE',
  '#F9A5FF', '#FFCC98', '#82F4F2', '#DFE4FF', '#93D9FD', '#BEE986', '#F8B782', '#A6D8FF',
];

export function Miniature({ id, size, live = false, interactive = false }: { id: number; size: number; live?: boolean; interactive?: boolean }) {
  const animated = live && id < illustrations.length;
  const still = [8, 7, 4][id] ?? 7;
  const index = useRef(new Animated.Value(still)).current;
  const touch = useMemo(() => {
    let first = still;
    return PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 4,
      onPanResponderGrant: () => index.stopAnimation(value => { first = value; }),
      onPanResponderMove: (_, g) => index.setValue(Math.max(0, Math.min(15, first + g.dx * 28 / size))),
    });
  }, [index, size, still]);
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
      <Animated.Image source={illustrations[id]} resizeMode="stretch" fadeDuration={0}
        style={{ width: size * 4, height: size * 4, transform: [
          { translateX: shift(true) }, { translateY: shift(false) },
        ] }} />
    </View>
  );
}

export type Flight = { id: number; ms: number; seq: number; point: { x: number; y: number } };

/** Coloured contact under the miniature follows the wrist, including during the quiet holds. */
export function PalmLight({ id, size }: { id: number; size: number }) {
  const tintColor = colors[id];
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
/** The three front objects occupy equal thirds. Other choices depart from the district control. */
function stream(width: number, height: number, plate: number, { id, point }: Flight) {
  const x0 = id < 3 ? width * (id + .5) / 3 : 52;
  const x1 = width / 2 + plate * (point.x - .5);
  const y1 = height / 2 + plate * (point.y - .5) / CLIP_ASPECT;
  const y0 = height + (id < 3 ? 73 : 21);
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
export const Light = memo(function Light({ flight, bounds, plate }: { flight: Flight; bounds: Bounds; plate: number }) {
  const progress = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const run = Animated.timing(progress, {
      toValue: 1, duration: flight.ms + 110, easing: Easing.linear, useNativeDriver: true,
    });
    run.start();
    return () => run.stop();
  }, [flight, progress]);
  const points = useMemo(() => stream(bounds.width, bounds.height, plate, flight),
    [bounds.width, bounds.height, plate, flight]);
  const arrival = flight.ms / (flight.ms + 110);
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
