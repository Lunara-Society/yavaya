import { memo, useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { useAudioPlayer } from 'expo-audio';
import type { Flight } from './Light';
import { showcases } from './showcase';

const JEWEL = require('../../assets/districts/nexus/jewel.png');
const IGNITION = require('../../assets/districts/nexus/ignition.m4a');

// Display whole cells only. Android can otherwise expose part of the next row
// between two decoder updates. A flat step on either side of each frame avoids it.
export const Frames = memo(function Frames({size, time, source, side}: {
  size: number; time: Animated.Value; source: number; side: number;
}) {
  const count = side * side;
  const inputRange = Array.from({length: count}, (_, i) => [i / count, (i + .99999) / count]).flat();
  const offset = (col: boolean) => time.interpolate({
    inputRange,
    outputRange: inputRange.map(p => -size * (col ? Math.floor(p * count) % side : Math.floor(p * side))),
    extrapolate: 'clamp',
  });
  return <View pointerEvents="none" style={{width: size, height: size, overflow: 'hidden'}}>
    <Animated.Image source={source} fadeDuration={0} resizeMode="stretch"
      style={{ width: size * side, height: size * side,
        transform: [{translateX: offset(true)}, {translateY: offset(false)}] }} />
  </View>;
});

export function Jewel({size, time}: {size: number; time: Animated.Value}) {
  return <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, {
    opacity: time.interpolate({inputRange:[0,.085,.894,1],outputRange:[0,1,1,0],extrapolate:'clamp'}),
    transform: [{scale: time.interpolate({inputRange:[0,.108,.87,1],outputRange:[.61,1,1,.65],extrapolate:'clamp'})}],
  }]}>
    <Frames size={size} time={time} source={JEWEL} side={8} />
  </Animated.View>;
}

/** Move the flare with the object even after the ribbon disappears. */
export const Contact = memo(function Contact({ size, flight, active }: {size: number; flight: Flight; active: boolean}) {
  const time = useRef(new Animated.Value(0)).current;
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!active) { setDone(true); return; }
    if (done) return;
    const play = Animated.timing(time, {toValue: 1, duration: 680,
      delay: Math.max(0, flight.ms - 216), easing: Easing.linear, useNativeDriver: true, isInteraction: false});
    play.start(({finished}) => { if (finished) setDone(true); });
    return () => play.stop();
  }, [time, flight, active, done]);
  if (done || !active) return null;
  // The projected light sheet has its base at .76 and the wrist lies at .99.
  return <View pointerEvents="none" style={{position:'absolute', left:-.286*size, top:-.202*size}}>
    <Frames size={size*1.57} time={time} source={showcases[flight.id].arrival()} side={4} />
  </View>;
});

export function useIgnition(flight: Flight | null, allow: boolean) {
  const motor=useAudioPlayer(IGNITION);
  const tone=useAudioPlayer(require('../../assets/districts/umbral/pulso.m4a'));
  const bike=!!flight&&showcases[flight.id]?.key==='yavayago';
  const engine=bike?motor:tone;
  const handled = useRef(0);
  useEffect(() => {
    if (!flight || !flight.pick || handled.current === flight.pick) return;
    handled.current = flight.pick;
    if (!allow) return;
    let active = true;
    engine.volume = bike ? .66 : .57;
    const rewind = engine.seekTo(0).catch(() => undefined);
    const timer = setTimeout(() => {
      void rewind.then(() => { if (active) engine.play(); });
    }, Math.max(0, flight.ms - 86));
    return () => {
      active = false;
      clearTimeout(timer);
      engine.pause();
    };
  }, [engine, flight, allow, bike]);
}
