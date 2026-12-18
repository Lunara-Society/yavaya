import { useEventListener } from 'expo';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, Vibration, View } from 'react-native';
import { S } from '../strings';
import { Frames } from './Contact';
import { colors } from './Light';
import { contacts, featherBox, nearestReach, contactBeat, impactFrame, arrivalFrame } from './reach';
import { showcases } from './showcase';

const takes = [
  require('../../assets/districts/nexus/touch-up.mp4'),
  require('../../assets/districts/nexus/touch.mp4'),
  require('../../assets/districts/nexus/touch-down.mp4'),
] as const;
const quill = require('../../assets/districts/nexus/feather.png');
const star = require('../../assets/districts/nexus/star.png');
type Props = { plate: number; id: number; sound: boolean; size: number };
type Hit = ReturnType<typeof nearestReach>;

function Signal({width}: {width: number}) {
  const time = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const cycle = Animated.loop(Animated.sequence([1, 0].map(toValue => Animated.timing(time, {
      toValue, duration: 1530, useNativeDriver: true, easing: Easing.inOut(Easing.sin), isInteraction: false,
    }))));
    cycle.start();
    return () => cycle.stop();
  }, [time]);
  const value = (a: number, b: number) => time.interpolate({ inputRange: [0, 1], outputRange: [a, b] });
  return (
    <Animated.View pointerEvents="none" style={{ width, height: width, transform: [
      { translateY: value(2.3, -2.3) }, { rotate: time.interpolate({inputRange:[0,1],outputRange:['-5deg','6deg']}) },
    ] }}>
      <Animated.Image source={star} fadeDuration={0} style={[StyleSheet.absoluteFill,
        {tintColor:'#FFB445', width, height:width, opacity:value(.32,.66)}]} />
      <Animated.Image source={quill} fadeDuration={0} style={{width,height:width}} />
      <Animated.Image source={star} fadeDuration={0} style={{position:'absolute',left:width*.43,top:width*.14,
        width:width*.42,height:width*.42,opacity:value(.15,.89),tintColor:'#FFEDB5'}} />
    </Animated.View>
  );
}

/** Mount the extra texture on demand only. The director stays mounted underneath and
 * retains the chosen district. No navigation or late seek runs when the gesture ends. */
function Response({hit, plate, sound, id, size, finish}: Props & { hit: Hit; finish: () => void }) {
  const opacity = useRef(new Animated.Value(0)).current;
  const pos = useRef(new Animated.Value(0)).current;
  const ray = useRef(new Animated.Value(0)).current;
  const [lit, setLit] = useState(false);
  const [rendered, setRendered] = useState(false);
  const last = useRef(-1);
  const player = useVideoPlayer(takes[hit.take]!, p => {
    p.muted = !sound;
    p.loop = false;
    p.audioMixingMode = 'mixWithOthers';
    p.timeUpdateEventInterval = .024;
  });
  useEventListener(player, 'playToEnd', finish);
  useEventListener(player, 'statusChange', ({status}) => { if (status === 'error') finish(); });
  useEventListener(player, 'timeUpdate', ({currentTime}) => {
    const frame = Math.floor(currentTime * 60);
    if (frame <= last.current) return;
    const beat = contactBeat(frame);
    if (beat === 'contact' && last.current < impactFrame && sound && Platform.OS === 'android') {
      Vibration.vibrate(10);
    }
    if (frame <= impactFrame || last.current < impactFrame) pos.setValue(Math.min(1, frame / impactFrame));
    if (beat === 'district') {
      if (last.current < arrivalFrame) setLit(true);
      ray.setValue(Math.min(1, (frame - arrivalFrame) / 40));
    } else if (beat === 'return' && last.current < 145) {
      setLit(false);
      Animated.timing(opacity,{toValue:0,duration:220,useNativeDriver:true}).start();
    }
    last.current = frame;
  });
  useEffect(() => { player.muted = !sound; }, [player, sound]);
  useEffect(() => {
    if (player.status === 'error') { finish(); return; }
    player.play();
    const guard = setTimeout(finish, 4900);
    return () => { clearTimeout(guard); opacity.stopAnimation(); };
  }, [player, finish, opacity]);
  const span = Math.max(24,plate * .174);
  const path = (axis: 'x' | 'y') => pos.interpolate({
    inputRange:[0,.35,1], outputRange:[hit.hit[axis],hit.hit[axis],hit.end[axis]], extrapolate:'clamp',
  });
  return <View pointerEvents="none" style={StyleSheet.absoluteFill}>
    <Animated.View style={[StyleSheet.absoluteFill,{opacity}]}>
      <VideoView player={player} nativeControls={false} surfaceType="textureView" contentFit="contain"
        style={StyleSheet.absoluteFill} onFirstFrameRender={() => {
          if (rendered || last.current >= 145) return;
          setRendered(true);
          Animated.timing(opacity, {toValue:1,duration:109,useNativeDriver:true}).start();
        }} />
    </Animated.View>
    <Animated.Image source={star} fadeDuration={0} style={{
      position:'absolute', width:span,height:span,left:-span/2,top:-span/2,tintColor:'#FFDA89',
      transform:[{translateX:path('x')},{translateY:path('y')}],
      opacity:pos.interpolate({inputRange:[0,.2,.86,1],outputRange:[1,.68,1,0]}),
    }} />
    {lit && <View style={{position:'absolute', left:plate * .827 - size * .785,
      top:plate * .476 - size * .702}}>
      <Animated.Image source={star} fadeDuration={0} style={{position:'absolute',width:size*1.57,height:size*1.57,
        tintColor:colors[id],opacity:ray.interpolate({inputRange:[0,.21,.93,1],outputRange:[0,.78,0,0]})}} />
      <Frames size={size*1.57} time={ray} source={showcases[id]!.arrival()} side={4} />
    </View>}
  </View>;
}

export function Feather(props: Props) {
  const { plate } = props;
  const [hit, setHit] = useState<Hit | null>(null);
  const finish = useCallback(() => setHit(null), []);
  const box = featherBox(plate);
  const unit = plate / 720;
  const span = Math.max(36, unit * 128);
  return (
    <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
      {!hit ? (
        <Pressable accessibilityRole="button" accessibilityLabel={S.guardianFeather}
          onPress={e => setHit(nearestReach(plate,e.nativeEvent.locationX,e.nativeEvent.locationY))}
          style={{position:'absolute', ...box}}>
          {({pressed}) => <View pointerEvents="none" style={{position:'absolute',
            left:contacts[1].x*unit-box.left-span/2,top:contacts[1].y*unit-box.top-span/2,
            transform:[{scale:pressed ? .89 : 1}]}}>
            <Signal width={span} />
          </View>}
        </Pressable>
      ) : <Response {...props} hit={hit} finish={finish} />}
    </View>
  );
}
