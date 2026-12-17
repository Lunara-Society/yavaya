import { useEventListener } from 'expo';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, Pressable, StyleSheet, View } from 'react-native';
import { CLIP_ASPECT } from '../design/tokens';
import { S } from '../strings';
import { after, anchor, arrivalMs, atSeam, retarget, segments, type Pose, type Selection } from './gesture';
import { Light, Miniature, type Flight } from './Light';

const STRIP = require('../../assets/districts/nexus/presentation.mp4');
const READY = require('../../assets/districts/nexus/ready.jpg');
const HELD = require('../../assets/districts/nexus/hold.jpg');
const track: number[][] = require('./palm.json');

type Props = {
  selected: Selection;
  active: boolean;
  sound: boolean;
  reduced: boolean;
  onObject: () => void;
};

/** Reuse one decoder. The sound, key light, fingers and palm rings share the same media clock. */
export function Presenter({ selected, active, sound, reduced, onObject }: Props) {
  const player = useVideoPlayer(STRIP, p => {
    p.muted = true;
    p.loop = false;
    p.audioMixingMode = 'mixWithOthers';
    p.timeUpdateEventInterval = .04;
  });
  const [bounds, setBounds] = useState({ width: 0, height: 0 });
  const [firstFrame, setFirstFrame] = useState(false);
  const [failed, setFailed] = useState(false);
  const [flight, setFlight] = useState<Flight | null>(null);
  const [traveling, setTraveling] = useState(false);
  const [object, setObject] = useState<Selection>(null);
  const target = useRef<Selection>(null);
  const pose = useRef<Pose>('ready');
  const started = useRef(false);
  const seq = useRef(0);
  const reveal = useRef(new Animated.Value(0)).current;
  const yOffset = useRef(new Animated.Value(0)).current;
  const xOffset = useRef(new Animated.Value(0)).current;
  const still = reduced || failed;
  const moving = active && !still;
  const plate = Math.min(bounds.width, bounds.height * CLIP_ASPECT);
  const height = plate / CLIP_ASPECT;
  const palm = anchor(track, 4);
  const size = plate * .282;
  const left = (bounds.width - plate) / 2;
  const top = (bounds.height - height) / 2;

  const launch = useCallback((id: number, ms: number) => {
    setFlight({ id, ms, seq: ++seq.current });
  }, []);

  const playSection = useCallback((name: Pose) => {
    const start = segments[name][0];
    pose.current = name;
    player.currentTime = start;
    if (name === 'lower' || name === 'ready') setFlight(null);
    if ((name === 'receive' || name === 'exchange') && target.current !== null) {
      launch(target.current, arrivalMs(name, start));
    }
    player.play();
  }, [launch, player]);

  const begin = useCallback(() => {
    if (started.current || !moving || !plate || player.status !== 'readyToPlay') return;
    started.current = true;
    target.current = selected;
    playSection(selected === null ? 'ready' : 'receive');
  }, [moving, plate, player, selected, playSection]);

  useEventListener(player, 'statusChange', ({ status }) => {
    if (status === 'error') setFailed(true);
    if (status === 'readyToPlay') begin();
  });
  useEventListener(player, 'timeUpdate', ({ currentTime }) => {
    if (!started.current || !moving) return;
    const part = pose.current;
    if (atSeam(part, currentTime)) {
      playSection(after(part, target.current));
    } else if (part !== 'ready' && currentTime >= segments[part][0] && currentTime < segments[part][1]) {
      const p = anchor(track, currentTime);
      xOffset.setValue((p.x - palm.x) * plate);
      yOffset.setValue((p.y - palm.y) * height);
    }
  });
  useEventListener(player, 'playToEnd', () => {
    if (moving && started.current && pose.current === 'ready') playSection(after('ready', target.current));
  });

  useEffect(() => {
    player.muted = !moving || !sound;
    if (player.status === 'error') setFailed(true);
    if (!moving) {
      player.pause();
      if (still) started.current = false;
      return;
    }
    if (started.current) player.play();
    else begin();
  }, [player, begin, moving, sound, still]);

  useEffect(() => {
    if (!moving || firstFrame) return;
    const timeout = setTimeout(() => setFailed(true), 4500);
    return () => clearTimeout(timeout);
  }, [moving, firstFrame]);

  useEffect(() => {
    if (!moving || !started.current || target.current === selected) return;
    target.current = selected;
    const current = pose.current;
    const next = retarget(current, selected);
    if (current !== next) playSection(next);
    else if (selected !== null && current !== 'lower') {
      // Mid-reach, the new selection takes over without a rewind.
      launch(selected, arrivalMs(current, player.currentTime));
    } else setFlight(null);
  }, [selected, player, moving, playSection, launch]);

  useEffect(() => {
    if (still) {
      xOffset.setValue(0);
      yOffset.setValue(0);
      setFlight(null);
      setTraveling(false);
      setObject(null);
      return;
    }
    if (!flight || selected === null || flight.id !== selected) {
      reveal.setValue(0);
      setTraveling(false);
      setObject(null);
      return;
    }
    reveal.setValue(0);
    setObject(flight.id);
    setTraveling(true);
    const animation = Animated.timing(reveal, {
      delay: Math.round(flight.ms * .61), duration: Math.round(flight.ms * .48),
      toValue: 1, useNativeDriver: true, easing: Easing.out(Easing.cubic),
    });
    animation.start(({finished}) => { if (finished) setTraveling(false); });
    return () => animation.stop();
  }, [flight, reveal, selected, still, xOffset, yOffset]);

  const visible = still ? selected : object === selected ? object : null;
  return (
    <View style={styles.container} onLayout={e => {
      const { width, height: h } = e.nativeEvent.layout;
      setBounds({ width, height: h });
    }}>
      <View pointerEvents="none" style={{ position: 'absolute', left, top, width: plate, height }}>
        <VideoView player={player} nativeControls={false} surfaceType="textureView" contentFit="contain"
          onFirstFrameRender={() => setFirstFrame(true)} style={StyleSheet.absoluteFill} />
        {(!firstFrame || still) && <Image source={still && selected !== null ? HELD : READY}
          resizeMode="contain" fadeDuration={0} style={styles.fill} />}
      </View>
      {visible !== null && plate > 0 ? (
        <Animated.View style={{
          position: 'absolute', left: left + plate * palm.x - size / 2, top: top + height * palm.y - size / 2,
          opacity: still ? 1 : reveal, transform: [
            { translateX: xOffset }, { translateY: yOffset },
            { scale: still ? 1 : reveal.interpolate({inputRange: [0, .8, 1], outputRange: [.36, 1.036, 1]}) },
          ],
        }}>
          <Pressable accessibilityRole="button" accessibilityLabel={visible === 0 ? S.cinema : S.dismissDistrict}
            onPress={onObject} hitSlop={10}>
            <Miniature key={visible} size={size} id={visible} live={moving} />
          </Pressable>
        </Animated.View>
      ) : null}
      {moving && traveling && flight && flight.id === selected && plate > 0 && <Light key={flight.seq} bounds={bounds} plate={plate} flight={flight} />}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, width: '100%', overflow: 'visible', zIndex: 1 },
  fill: { width: '100%', height: '100%', backgroundColor: '#000000' },
});
