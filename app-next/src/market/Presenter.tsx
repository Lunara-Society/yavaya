import { useEventListener } from 'expo';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, Pressable, StyleSheet, View } from 'react-native';
import { CLIP_ASPECT } from '../design/tokens';
import { S } from '../strings';
import {
  after, anchor, arrivalMs, catchFrame, fps, retarget, takes, withinTake,
  type createDirector, type Pose, type Selection, type Take,
} from './gesture';
import { Light, Miniature, PalmLight, type Flight } from './Light';

const STRIP = require('../../assets/districts/nexus/presentation.mp4');
const READY = require('../../assets/districts/nexus/ready.jpg');
const HELD = require('../../assets/districts/nexus/hold.jpg');
const track: number[][] = require('./palm.json');
const palm = anchor(track, takes.hold[0].start);

type Props = {
  selected: Selection;
  active: boolean;
  sound: boolean;
  reduced: boolean;
  direct: ReturnType<typeof createDirector>;
  onObject: () => void;
};

/** One decoder for all the takes. Wait for the seek before starting the light and reveal. */
export function Presenter({ selected, active, sound, reduced, direct, onObject }: Props) {
  const player = useVideoPlayer(STRIP, p => {
    p.muted = true;
    p.loop = false;
    p.audioMixingMode = 'mixWithOthers';
    p.timeUpdateEventInterval = .025;
  });
  const [bounds, setBounds] = useState({ width: 0, height: 0 });
  const [firstFrame, setFirstFrame] = useState(false);
  const [failed, setFailed] = useState(false);
  const [flight, setFlight] = useState<Flight | null>(null);
  const [traveling, setTraveling] = useState(false);
  const target = useRef<Selection>(null);
  const pose = useRef<Pose>('ready');
  const take = useRef<Take>(takes.ready[0]);
  const lastFrame = useRef<number>(takes.ready[0].start);
  const pending = useRef(false);
  const seeking = useRef(false);
  const started = useRef(false);
  const seq = useRef(0);
  const reveal = useRef(new Animated.Value(0)).current;
  const yOffset = useRef(new Animated.Value(0)).current;
  const xOffset = useRef(new Animated.Value(0)).current;
  const still = reduced || failed;
  const moving = active && !still;
  const plate = Math.min(bounds.width, bounds.height * CLIP_ASPECT);
  const height = plate / CLIP_ASPECT;
  const size = plate * .277;
  const left = (bounds.width - plate) / 2;
  const top = (bounds.height - height) / 2;

  const launch = useCallback((id: number, frame: number) => {
    const ms = arrivalMs(take.current, frame);
    const end = Math.min(take.current.end - 1, frame + Math.round(ms * fps / 1000));
    setFlight({ id, ms, seq: ++seq.current, point: anchor(track, end) });
  }, []);

  const playSection = useCallback((name: Pose) => {
    const section = direct(name, target.current);
    const start = name === 'catchUp' ? catchFrame(lastFrame.current) : section.start;
    take.current = section;
    pose.current = name;
    lastFrame.current = start;
    seeking.current = true;
    pending.current = name === 'receive' || name === 'exchange' || name === 'catchUp';
    if (name !== 'hold') setFlight(null);
    player.currentTime = start / fps;
    player.play();
  }, [direct, player]);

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
    const frame = Math.round(currentTime * fps);
    const section = take.current;
    // Old frames can still arrive on Android after a seek.
    if (frame < lastFrame.current) return;
    if (!withinTake(section, frame)) {
      // If the UI was blocked past the guard, do not run into an unrelated performance.
      if (!seeking.current && frame >= section.end) playSection(after(pose.current, target.current));
      return;
    }
    seeking.current = false;
    lastFrame.current = frame;
    if (pending.current) {
      pending.current = false;
      if (target.current !== null) launch(target.current, frame);
    }
    if (pose.current !== 'ready') {
      const p = anchor(track, frame);
      xOffset.setValue((p.x - palm.x) * plate);
      yOffset.setValue((p.y - palm.y) * height);
    }
    if (frame >= section.end - 2) playSection(after(pose.current, target.current));
  });
  useEventListener(player, 'playToEnd', () => {
    if (moving && started.current && pose.current === 'catchUp') {
      if (pending.current && target.current !== null) launch(target.current, lastFrame.current);
      playSection(after('catchUp', target.current));
    }
  });

  useEffect(() => {
    player.muted = !moving || !sound;
    if (player.status === 'error') setFailed(true);
    if (!moving) {
      player.pause();
      if (still) {
        started.current = false;
        pending.current = false;
        setFlight(null);
        xOffset.setValue(0);
        yOffset.setValue(0);
      }
      return;
    }
    if (started.current) player.play();
    else begin();
  }, [player, begin, moving, sound, still, xOffset, yOffset]);

  useEffect(() => {
    if (!moving || firstFrame) return;
    const timeout = setTimeout(() => setFailed(true), 4500);
    return () => clearTimeout(timeout);
  }, [moving, firstFrame]);

  useEffect(() => {
    if (!moving || !started.current || target.current === selected) return;
    target.current = selected;
    const next = retarget(pose.current, selected, lastFrame.current);
    if (pose.current !== next) playSection(next);
    else if (selected !== null && !pending.current) launch(selected, lastFrame.current);
    else setFlight(null);
  }, [selected, moving, playSection, launch]);

  useEffect(() => {
    reveal.setValue(0);
    if (!flight || flight.id !== selected || still) {
      setTraveling(false);
      return;
    }
    setTraveling(true);
    const animation = Animated.timing(reveal, {
      delay: Math.round(flight.ms * .73), duration: Math.round(flight.ms * .27) + 126,
      toValue: 1, useNativeDriver: true, easing: Easing.out(Easing.cubic),
    });
    animation.start(({finished}) => {
      if (finished && flight.seq === seq.current) setTraveling(false);
    });
    return () => animation.stop();
  }, [flight, reveal, selected, still]);

  const visible = still ? selected : flight?.id === selected ? selected : null;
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
          width: size, height: size, opacity: still ? 1 : reveal, transform: [
            { translateX: xOffset }, { translateY: yOffset },
            { scale: still ? 1 : reveal.interpolate({inputRange: [0, .8, 1], outputRange: [.32, 1.035, 1]}) },
          ],
        }}>
          <PalmLight id={visible} size={size} />
          <Pressable accessibilityRole="button" accessibilityLabel={visible === 0 ? S.cinema : S.dismissDistrict}
            onPress={onObject} hitSlop={10}>
            <Miniature key={visible} size={size} id={visible} live={moving} />
          </Pressable>
        </Animated.View>
      ) : null}
      {moving && traveling && flight && flight.id === selected && plate > 0 &&
        <Light key={flight.seq} bounds={bounds} plate={plate} flight={flight} />}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, width: '100%', overflow: 'visible', zIndex: 1 },
  fill: { width: '100%', height: '100%', backgroundColor: '#000000' },
});
