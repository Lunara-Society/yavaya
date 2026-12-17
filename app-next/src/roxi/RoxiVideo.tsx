import { useEventListener } from 'expo';
import { useVideoPlayer, VideoView, type VideoPlayer } from 'expo-video';
import { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { color, timing } from '../design/tokens';
import { GREETING_AT_SECONDS } from './greeting';
import type { Phase } from './presence';

/** Her three clips (AX-D086, app-next/tools/roxi-video/README.md), used exactly as the owner made them. */
const APPEAR = require('../../assets/roxi/roxi-appear.mp4');
const IDLE = require('../../assets/roxi/roxi-idle-loop.mp4');
const LEAVE = require('../../assets/roxi/roxi-disappear.mp4');

/** How often (seconds) the appear clip reports its position, to catch the greeting moment. */
const POSITION_EVERY_S = 0.25;

/** One frame at 30 fps: the idle clip is shown before the appear clip is hidden, so no black frame shows between them. */
const HANDOVER_MS = 34;

type Props = {
  phase: Phase;
  onAppeared: () => void;
  onLeft: () => void;
  /** Once per arrival, when the appear clip reaches GREETING_AT_SECONDS. */
  onGreetMoment?: () => void;
};

/** From its first frame: `replay` seeks to the start and plays. */
const restart = (player: VideoPlayer): void => player.replay();

/**
 * Roxi on the stage. The three clips are stacked and all loaded up front; only the opacity
 * of each layer changes, so switching from one to the next never waits for a file.
 * The appear clip ends on the idle loop's first frame and the idle loop ends where it
 * starts, so those two hand-overs are cuts; leaving fades into the disappear clip from
 * wherever the idle loop happens to be.
 * On Android the clips are drawn as ordinary views (textureView): the default surfaceView
 * ignores layer opacity and stacking, which hid the appear clip behind the others.
 */
export function RoxiVideo({ phase, onAppeared, onLeft, onGreetMoment }: Props) {
  const appear = useVideoPlayer(APPEAR);
  const idle = useVideoPlayer(IDLE);
  const leave = useVideoPlayer(LEAVE);

  // Only the idle clip repeats. The appear and disappear clips carry her sound effects, timed
  // into the files themselves (owner, 17 Dec: music out, effects in); the idle loop is silent.
  useEffect(() => {
    Object.assign(appear, { loop: false, muted: false, timeUpdateEventInterval: POSITION_EVERY_S });
    Object.assign(idle, { loop: true, muted: true });
    Object.assign(leave, { loop: false, muted: false });
  }, [appear, idle, leave]);

  const appearOpacity = useRef(new Animated.Value(0)).current;
  const idleOpacity = useRef(new Animated.Value(0)).current;
  const leaveOpacity = useRef(new Animated.Value(0)).current;

  useEventListener(appear, 'playToEnd', onAppeared);

  // The greeting moment fires once per arrival; a new arrival re-arms it.
  const greetFired = useRef(false);
  useEventListener(appear, 'timeUpdate', ({ currentTime }) => {
    if (phase !== 'appearing' || greetFired.current || currentTime < GREETING_AT_SECONDS) return;
    greetFired.current = true;
    onGreetMoment?.();
  });
  useEventListener(leave, 'playToEnd', onLeft);

  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = [];
    const ENTER: Record<Phase, () => void> = {
      hidden: () => {
        [appear, idle, leave].forEach((p) => p.pause());
        [appearOpacity, idleOpacity, leaveOpacity].forEach((o) => o.setValue(0));
      },
      appearing: () => {
        greetFired.current = false;
        leave.pause();
        leaveOpacity.setValue(0);
        idleOpacity.setValue(0);
        appearOpacity.setValue(1);
        restart(appear);
      },
      idle: () => {
        restart(idle);
        idleOpacity.setValue(1);
        timers.push(setTimeout(() => { appearOpacity.setValue(0); appear.pause(); }, HANDOVER_MS));
      },
      leaving: () => {
        restart(leave);
        Animated.timing(leaveOpacity, { toValue: 1, duration: timing.leaveFadeMs, useNativeDriver: true }).start(() => {
          idle.pause();
          idleOpacity.setValue(0);
          appearOpacity.setValue(0);
        });
      },
    };
    ENTER[phase]();
    return () => timers.forEach(clearTimeout);
  }, [phase, appear, idle, leave, appearOpacity, idleOpacity, leaveOpacity]);

  return (
    <View style={[StyleSheet.absoluteFill, styles.stage]} pointerEvents="none">
      {([[appear, appearOpacity], [idle, idleOpacity], [leave, leaveOpacity]] as const).map(([player, opacity], i) => (
        <Animated.View key={i} style={[StyleSheet.absoluteFill, { opacity }]}>
          <VideoView player={player} style={StyleSheet.absoluteFill} contentFit="cover" nativeControls={false} surfaceType="textureView" />
        </Animated.View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  stage: { backgroundColor: color.void },
});
