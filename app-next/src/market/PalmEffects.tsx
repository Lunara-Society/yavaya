import { memo, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, Vibration, View } from 'react-native';

const star = require('../../assets/districts/nexus/star.png');
type Beat = { time: Animated.Value; size: number };
type Light = Beat & { tint: string };

function curve(time: Animated.Value, inputRange: number[], outputRange: number[]) {
  return time.interpolate({ inputRange, outputRange, extrapolate: 'clamp' });
}

/** Two fine expanding fronts with a bright core. The screen receives the impulse
 * even when the selected object is already moving towards the viewer. */
export function Pulse({ time, size, tint }: Light) {
  return <View pointerEvents="none" style={StyleSheet.absoluteFill}>
    {[0, .135].map((delay, i) => (
      <Animated.View key={i} style={[StyleSheet.absoluteFill, {
        borderWidth: i ? 1.2 : .68, borderColor: i ? '#FFF2CC' : tint, borderRadius: size / 2,
        opacity: curve(time, [delay, delay + .121, .67, 1], [0, .86, .19, 0]),
        transform: [{scale: curve(time, [delay, .48, 1], [.054, i ? .77 : 1.23, i ? 1.6 : 2.12])}],
      }]} />
    ))}
    <Animated.Image source={star} fadeDuration={0} style={{
      width: size, height: size, tintColor: tint,
      opacity: curve(time, [0, .121, .34, .72, 1], [0, 1, .71, .21, 0]),
      transform: [{scale: curve(time, [0, .3, .72, 1], [.12, .95, 1.51, 1.85])}],
    }} />
  </View>;
}

export function TapResponse({size, tint, tactile}: {size: number; tint: string; tactile: boolean}) {
  const time = useRef(new Animated.Value(0)).current;
  const vibrated = useRef(false);
  useEffect(() => {
    if (!vibrated.current && tactile && Platform.OS === 'android') Vibration.vibrate(9);
    vibrated.current = true;
    const animation = Animated.timing(time, {
      toValue: 1, duration: 310, easing: Easing.out(Easing.quad), isInteraction: false, useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [time, tactile]);
  return <Pulse size={size} time={time} tint={tint} />;
}

/** All three hands start from the phone's local time. Only the seconds sweep moves
 * during this three-second appearance. Never schedule another wall clock timer. */
export const PalmDial = memo(function PalmDial({ size, time }: Beat) {
  const [now] = useState(() => new Date());
  const d = size * .773;
  const seconds = now.getSeconds() + now.getMilliseconds() / 1000;
  const minutes = now.getMinutes() + seconds / 60;
  const hours = now.getHours() % 12 + minutes / 60;
  const rotation = time.interpolate({
    inputRange: [0, 1], outputRange: [seconds * 6 + 'deg', (seconds + 177 / 60) * 6 + 'deg'],
  });
  return <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, {
    alignItems: 'center', justifyContent: 'center',
    opacity: curve(time, [0, .12, .87, 1], [0, 1, 1, 0]),
    transform: [{scale: curve(time, [0, .159, .27, .88, 1], [.45, 1.031, 1, 1, .55])}],
  }]}>
    <View style={{ width: d, height: d, borderRadius: d / 2, backgroundColor: '#080D13E8',
      borderColor: '#AC7733', borderWidth: 0, alignItems: 'center', justifyContent: 'center' }}>
      {[1, .934, .683].map((k, i) =>
        <View key={k} style={{ position: 'absolute', width: d*k, height: d*k, borderRadius: d*k/2,
          borderWidth: i ? .55 : 1.1, borderColor: ['#FFD17F','#926936','#564530'][i] }} />)}
      {Array.from({length: 12}, (_, i) =>
        <View key={i} style={{position: 'absolute', height: d*.84, width: 2, transform: [{rotate: i*30+'deg'}]}}>
          <View style={{width: i%3 ? .88 : 1.86, height: d*(i%3 ? .056 : .088), backgroundColor: '#FFE2A1'}} />
        </View>)}
      {[[hours*30, .215, 2], [minutes*6, .315, 1.3]].map(([angle, length, width], i) =>
        <View key={i} style={{position:'absolute', height:d*length*2, width, transform:[{rotate:angle+'deg'}]}}>
          <View style={{height:d*length, width, backgroundColor: i ? '#FFF1D1' : '#F9BE62', borderRadius: 1}} />
        </View>)}
      <Animated.View style={{position:'absolute', height:.793*d, width:1, transform:[{rotate:rotation}]}}>
        <View style={{height:.482*d, width:.94, backgroundColor:'#88E9F4'}} />
      </Animated.View>
      <View style={{width: d*.072, height: d*.072, borderRadius: d, backgroundColor:'#FFD58F'}} />
    </View>
    <Animated.Image source={star} fadeDuration={0} style={{position:'absolute', width:size, height:size,
      tintColor:'#FFDF95', opacity:curve(time,[0,.24,.68,.91,1],[0,.31,.12,.41,0]),
      transform:[{translateX:curve(time,[0,1],[-d*.42,d*.42])},{translateY:-d*.303}]}} />
  </Animated.View>;
});

/** Perspective tracks measured on the 16 angle sheets. This light pass is mounted
 * once, on the active hand only. No additional videos or timers for the rail. */
export const LivingLight = memo(function LivingLight({district, size, angle}: {
  district: string; size: number; angle: Animated.Value;
}) {
  const time = useRef(new Animated.Value(0)).current;
  const duration = district === 'salud' ? 883 : district === 'yavayago' ? 1940 : district === 'hogar' ? 7800 : 3870;
  useEffect(() => {
    const play = Animated.loop(Animated.timing(time, {
      toValue: 1, duration, easing: Easing.linear, useNativeDriver: true, isInteraction: false,
    }));
    play.start();
    return () => play.stop();
  }, [time, duration]);
  const angleAt = (a: number, b: number, c: number) => curve(angle, [0,7.5,15], [a*size,b*size,c*size]);
  function flare(x: number | ReturnType<typeof curve>, y: number | ReturnType<typeof curve>,
    span: number, tintColor: string, exposure: ReturnType<typeof curve>, aspect=1) {
    const w = span * size;
    return <Animated.Image source={star} fadeDuration={0} resizeMode="stretch" style={{
      position:'absolute', left:-w/2, top:-w*.5*aspect, width:w, height:w*aspect, opacity:exposure,
      tintColor, transform:[{translateX:x},{translateY:y}],
    }} />;
  }
  const shine = curve(time, [0,.36,.52,.77,1], [0,.12,.93,0,0]);
  if (district === 'salud') {
    const beat = curve(time,[0,.108,.225,.319,.477,1],[.1,.87,.18,.52,.1,.1]);
    return <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {flare(size*.467,size*.496,.88,'#EF334A',beat)}
      {flare(curve(time,[0,.44,1],[0,.53*size,size]),curve(time,[0,.273,.33,.416,.49,.535,.654,1],
        [.5,.5,.325,.67,.411,.572,.5,.5].map(y=>y*size)),.259,'#8FFBFF',
        curve(time,[0,.07,.79,1],[0,.93,.88,0]))}
    </View>;
  }
  if (district === 'yavayago') return flare(angleAt(.706,.771,.77),angleAt(.466,.4,.374),.585,'#FFCA77',
    curve(time,[0,.14,.21,.25,.35,.49,.68,1],[.39,.51,.97,.68,.82,.38,.63,.39]),.38);
  if (district === 'santuario') {
    // Trace the doorway across all sixteen views of the white facade.
    const entry = angleAt(152/256, .50, 103/256);
    const warmth = curve(time, [0,.16,.24,.38,.46,.52,.64,.69,.83,1],
      [.21,.34,.28,.49,.44,.58,.41,.48,.29,.21]);
    return <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {flare(entry, size*.685, .205, '#FFCD7B', warmth, 1.45)}
      {flare(entry, size*.756, .376, '#FFAE56', warmth, .19)}
      {flare(angleAt(.38,.321,.246),angleAt(.46,.465,.49),.17,'#FFD288',shine)}
      {flare(angleAt(.757,.679,.614),angleAt(.49,.465,.46),.17,'#FFD288',
        curve(time, [0,.42,.58,.73,.91,1], [0,0,.15,.65,0,0]))}
    </View>;
  }
  if (district === 'hogar') {
    const dusk = curve(time,[0,.38,.59,.91,1],[.07,.72,.83,.09,.07]);
    return <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {flare(angleAt(.286,.381,.51),size*.58,.287,'#FFB34A',dusk)}
      {flare(angleAt(.554,.656,.763),size*.595,.26,'#FFCD68',dusk)}
    </View>;
  }
  if (district === 'campo') return flare(curve(time,[0,1],[size*.392,size*.619]),
    curve(time,[0,.52,.72,1],[.12*size,.472*size,.717*size,.77*size]),.317,'#A7FBDC',shine);
  return flare(curve(time,[0,1],[.11*size,.91*size]),curve(time,[0,1],[.79*size,.242*size]),.48,'#FFF3BB',shine,.371);
});

