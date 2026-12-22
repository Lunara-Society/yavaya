import { useEffect } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import type { Act } from '../engine/aidActs';
import { createAidScene, type Clock } from '../engine/aidScene';
import { useStill } from '../hub/feel';
import { Turntable } from '../hub/Turntable';
import { useScene } from '../hub/useScene';
import { ACTS } from '../words/aid';

/** The two people who show it: from one side of the phone to the other, and melting into the page above and below. */
const WIDE = 0.96;
const TALLEST = 420;
/** Never more of the screen than this: what has to be done is read over it, and counted and answered under it. */
const OF_SCREEN = 0.42;
const SMALL = 720;
const OF_SMALL = 0.34;
const PAGE = 18;

type Props = {
  act: Act;
  /** What their hands keep time with (engine/aidScene.ts). */
  time?: Clock | 'finger' | null;
  /** How many times a finger has pushed. */
  pushes?: number;
  /** The whole of it answers to a touch: nothing turns. */
  onPush?: () => void;
};
export function AidStage({ act, time = null, pushes = 0, onPush }: Props) {
  const { width, height } = useWindowDimensions();
  const still = useStill();
  const { scene, make, stir } = useScene(createAidScene, (made) => { made.show(act); made.keep(time); }, [act, time]);
  useEffect(() => { if (pushes > 0) scene.current?.push(); }, [pushes, scene]);
  return (
    <View style={styles.window}>
      <Turntable make={make} scene={scene} active still={still} stir={stir} label={ACTS[act]} height={Math.round(Math.min(TALLEST, width * WIDE, height * (height < SMALL ? OF_SMALL : OF_SCREEN)))} />
      <View pointerEvents="none" style={[styles.edge, styles.above]} />
      <View pointerEvents="none" style={[styles.edge, styles.below]} />
      {onPush ? <View style={StyleSheet.absoluteFill} onStartShouldSetResponder={() => true} onResponderGrant={onPush} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  window: { marginHorizontal: -PAGE },
  edge: { position: 'absolute', left: 0, right: 0 },
  above: { top: 0, height: 30, backgroundImage: 'linear-gradient(180deg, #04060A 0%, rgba(4,6,10,0) 100%)' },
  below: { bottom: 0, height: 52, backgroundImage: 'linear-gradient(0deg, #04060A 0%, rgba(4,6,10,0) 100%)' },
});
