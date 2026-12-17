import { memo, useEffect, useRef } from 'react';
import { Animated, Easing, Image, StyleSheet, View } from 'react-native';

const illustrations = [
  require('../../assets/districts/nexus/mercado.png'),
  require('../../assets/districts/nexus/santuario.png'),
  require('../../assets/districts/nexus/movilidad.png'),
];
const symbols = require('../../assets/districts/nexus/symbols.png');
const star = require('../../assets/districts/nexus/star.png');

const frames = Array.from({ length: 16 }, (_, i) => i);
const steps = frames.flatMap(i => i === 15 ? [15] : [i, i + .999]);
const colors = ['#77E9EB', '#FFD286', '#FF8164'];

export function Miniature({ id, size, live = false }: { id: number; size: number; live?: boolean }) {
  const animated = live && id < illustrations.length;
  const still = [8, 7, 4][id] ?? id;
  const index = useRef(new Animated.Value(still)).current;
  useEffect(() => {
    if (!animated) { index.setValue(still); return; }
    index.setValue(0);
    const duration = [1480, 2400, 1890][id];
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
    <View pointerEvents="none" style={{ overflow: 'hidden', width: size, height: size }}>
      <Animated.Image source={illustrations[id] ?? symbols} resizeMode="stretch" fadeDuration={0}
        style={{ width: size * 4, height: size * 4, transform: [
          { translateX: shift(true) }, { translateY: shift(false) },
        ] }} />
    </View>
  );
}

export type Flight = { id: number; ms: number; seq: number };
export type Bounds = { width: number; height: number };
/** The three front objects occupy equal thirds. Other choices depart from the district control. */
function stream(width: number, height: number, plate: number, id: number) {
  const x0 = id < 3 ? width * (id + .5) / 3 : width / 2;
  const x1 = width / 2 + plate * .315;
  const y1 = height / 2 - plate * .50;
  const y0 = height + (id < 3 ? 83 : 20);
  return Array.from({ length: 25 }, (_, n) => {
    const p = n / 24, t = 1 - p, f = 3 * p * t;
    return {
      x: x0 * t ** 3 + (x0 + 5) * t * f + (x1 + plate * .14) * p * f + x1 * p ** 3,
      y: y0 * t ** 3 + (y0 - plate * .56) * t * f + (y1 + 50) * p * f + y1 * p ** 3,
    };
  });
}

/** Drive the ribbons and the leading highlight on the UI thread, including on a busy JS frame. */
export const Light = memo(function Light({ flight, bounds, plate }: { flight: Flight; bounds: Bounds; plate: number }) {
  const progress = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const run = Animated.timing(progress, {
      toValue: 1, duration: flight.ms + 95, easing: Easing.linear, useNativeDriver: true,
    });
    run.start();
    return () => run.stop();
  }, [flight, progress]);
  const points = stream(bounds.width, bounds.height, plate, flight.id);
  const tone = colors[flight.id] ?? '#FFD994';
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {Array.from({ length: 29 }, (_, i) => {
        const radius = i === 0 ? 43 : i < 4 ? 12 - i : 1.4 + (i % 4) * .86;
        const delay = i / 182;
        const inputRange = points.map((_, k) => delay + .805 * k / 24);
        const coordinate = (key: 'x' | 'y') => progress.interpolate({
          inputRange,
          outputRange: points.map((p, k) => p[key] - radius +
            (i > 4 ? Math.sin(k / 24 * Math.PI) * Math.sin(i * 37 + k * .41) * Math.min(15, i * .82) : 0)),
          extrapolate: 'clamp',
        });
        return (
          <Animated.View key={i} style={{
            position: 'absolute', width: radius * 2, height: radius * 2,
            opacity: progress.interpolate({ inputRange: [delay, delay + .07, .78, .998],
              outputRange: [0, 1 - i / 33, 1 - i / 34, 0], extrapolate: 'clamp' }),
            transform: [{ translateX: coordinate('x') }, { translateY: coordinate('y') }],
            borderRadius: radius, backgroundColor: i < 4 ? 'transparent' : i % 2 ? tone : '#FFE7A7',
          }}>
            {i < 4 && <Image source={star} fadeDuration={0} style={{ width: 2 * radius, height: 2 * radius }} />}
          </Animated.View>
        );
      })}
    </View>
  );
});
