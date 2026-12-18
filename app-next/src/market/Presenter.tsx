import { useEventListener } from 'expo';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, Pressable, StyleSheet, View } from 'react-native';
import { framing, scaleOf, signature } from './continuity';
import { colors } from './Light';
import type { ReactNode } from 'react';
import { S } from '../strings';
import {
  after, anchor, arrivalMs, attention, resting, seekTime, catchFrame, fps, retarget, takes, withinTake,
  type createDirector, type Pose, type Selection, type Take,
} from './gesture';
import { Light, Miniature, PalmLight, type Flight } from './Light';

const RIM = require('../../assets/districts/nexus/refraction.png');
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
  portrait?: ReactNode;
  expanded: boolean;
  talking: boolean;
  response: number;
  onExpanded: (id: number) => void;
};

/** One decoder for all the takes. Wait for the seek before starting the light and reveal. */
export function Presenter({ selected, active, sound, reduced, direct, onObject, expanded, talking, response, onExpanded, portrait }: Props) {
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
  const welcoming = !!portrait;
  useEffect(() => {
    if (!welcoming) return;
    started.current = false;
    pending.current = false;
    setFlight(null);
    player.currentTime = 0;
  }, [player, welcoming]);
  const {plate, height, left, top} = framing(bounds.width, bounds.height);
  const size = plate * scaleOf(selected ?? 0);
  const expand = useRef(new Animated.Value(0)).current;
  const engaged = useRef(talking);
  const answer = useRef(response);
  const pendingNod = useRef(false);
  useEffect(() => {
    engaged.current = talking;
    if (!talking) pendingNod.current = false;
    else if (answer.current !== response) pendingNod.current = true;
    answer.current = response;
  }, [talking, response]);
  const launch = useCallback((id: number, frame: number) => {
    const ms = arrivalMs(take.current, frame);
    const end = Math.min(take.current.end - 1, frame + Math.round(ms * fps / 1000));
    setTraveling(true);
    setFlight({ id, ms, seq: ++seq.current, point: anchor(track, end) });
  }, []);

  const playSection = useCallback((name: Pose) => {
    name = attention(name, engaged.current, pendingNod.current);
    if (name === 'ack') pendingNod.current = false;
    const section = direct(name, target.current);
    const start = name === 'catchUp' ? catchFrame(lastFrame.current) : section.start;
    take.current = section;
    pose.current = name;
    lastFrame.current = start;
    seeking.current = true;
    pending.current = name === 'receive' || name === 'exchange' || name === 'catchUp';
    if (name !== 'hold') setFlight(null);
    player.currentTime = seekTime(start);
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
    if (!resting(pose.current)) {
      const p = anchor(track, frame);
      xOffset.setValue((p.x - palm.x) * plate);
      yOffset.setValue((p.y - palm.y) * height);
    }
    if (frame >= section.end - 2) playSection(after(pose.current, target.current));
  });
  useEventListener(player, 'playToEnd', () => {
    if (moving && started.current && !seeking.current) {
      if (pending.current && target.current !== null) launch(target.current, lastFrame.current);
      playSection(after(pose.current, target.current));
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

  // Android can grant audio focus to the call and pause a muted texture. A stalled
  // seek gets one retry. On persistent decoder failure, use the matching still.
  useEffect(() => {
    if (!moving) return;
    let sampled = -1;
    let retries = 0;
    const timer = setInterval(() => {
      if (!started.current) return;
      if (sampled !== lastFrame.current) { sampled = lastFrame.current; retries = 0; return; }
      if (++retries > 1) { setFailed(true); return; }
      player.currentTime = seekTime(lastFrame.current);
      player.play();
    }, 1300);
    return () => clearInterval(timer);
  }, [moving, player]);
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
    else if (selected === null && talking && pose.current === 'ready') playSection('listen');
    else if (selected !== null && !pending.current) launch(selected, lastFrame.current);
    else setFlight(null);
  }, [selected, moving, playSection, launch, talking]);

  useEffect(() => {
    reveal.setValue(0);
    if (!flight || flight.id !== selected || still) {
      setTraveling(false);
      return;
    }
    setTraveling(true);
    const animation = Animated.timing(reveal, {
      delay: Math.round(flight.ms * .73), duration: Math.round(flight.ms * .27) + signature(flight.id).settle,
      toValue: 1, useNativeDriver: true, easing: Easing.out(Easing.cubic),
    });
    animation.start(({finished}) => {
      if (finished && flight.seq === seq.current) setTraveling(false);
    });
    return () => animation.stop();
  }, [flight, reveal, selected, still]);

  const visible = still ? selected : flight?.id === selected ? selected : null;
  // Keep the mounted decoder and its wrist offsets while the object comes forward.
  const ready = visible !== null && (still || !traveling);
  useEffect(() => {
    const zoom = expanded && ready;
    const animation = Animated.timing(expand, {
      toValue: zoom ? 1 : 0, duration: reduced ? 0 : zoom ? 365 : 255,
      easing: Easing.inOut(Easing.cubic), useNativeDriver: true,
    });
    animation.start(({finished}) => { if (finished && zoom && visible !== null) onExpanded(visible); });
    return () => animation.stop();
  }, [expanded, ready, expand, reduced, onExpanded, visible]);
  const to = (a: number,b: number) => expand.interpolate({inputRange:[0,1],outputRange:[a,b]});
  const zoomFactor = size ? Math.min(bounds.width * .75, bounds.height * .74, 309) / size : 1;
  const rot = signature(selected ?? 0).turn;
  const fade = still ? 1 : reveal;

  return (
    <View style={styles.container} onLayout={e => {
      const { width, height: h } = e.nativeEvent.layout;
      setBounds({ width, height: h });
    }}>
      <Animated.View pointerEvents="none" style={{ position: 'absolute', left, top, width: plate, height, opacity: to(1, .09) }}>
        <VideoView player={player} nativeControls={false} surfaceType="textureView" contentFit="contain"
          onFirstFrameRender={() => setFirstFrame(true)} style={StyleSheet.absoluteFill} />
        {(!firstFrame || still) && <Image source={still && selected !== null ? HELD : READY}
          resizeMode="contain" fadeDuration={0} style={styles.fill} />}
        {visible !== null && <Animated.Image source={RIM} fadeDuration={0} resizeMode="stretch"
          style={{position:'absolute',width:plate,height,tintColor:colors[visible],
            opacity: still ? .74 : reveal.interpolate({inputRange:[0,.58,1],outputRange:[0,1,.74]})}} />}
      </Animated.View>
      {portrait && (
        // The 960 × 1280 entrance extends the 720 × 1280 body plate by 120px on each side.
        // Keep this layer outside the original portrait so Android cannot clip the smoke.
        <View pointerEvents="none" style={{ position: 'absolute', left: left - plate / 6, top,
          width: plate * 4 / 3, height }}>
          {portrait}
        </View>
      )}
      {visible !== null && plate > 0 ? (
        <Animated.View style={{
          position: 'absolute', left: left + plate * palm.x - size / 2, top: top + height * palm.y - size / 2,
          width: size, height: size, opacity: fade, transform: [
            { translateX: Animated.add(Animated.multiply(xOffset,to(1,0)),to(0,plate*(.5-palm.x))) },
            { translateY: Animated.add(Animated.multiply(yOffset,to(1,0)),to(0,height*(.5-palm.y))) },

            { rotate: still ? '0deg' : reveal.interpolate({inputRange:[0,.76,1],outputRange:[rot+'deg',(-rot*.12)+'deg','0deg']}) },
            { scale: Animated.multiply(to(1,zoomFactor), still ? 1 :
              reveal.interpolate({inputRange: [0, .8, 1], outputRange: [.32, 1.035, 1]})) },
          ],
        }}>
          <PalmLight id={visible} size={size} />
          <Pressable accessibilityRole="button" accessibilityLabel={expanded ? S.backToDistricts : S.showDistrict(S.districtNames[visible])}
            onPress={onObject} hitSlop={10}>
            <Miniature palm key={visible} size={size} id={visible} live={moving} interactive={expanded} />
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
