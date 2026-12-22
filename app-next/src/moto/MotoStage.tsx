import type { ComponentProps } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import type { MotoScene } from '../engine/motoScene';
import { Turntable } from '../hub/Turntable';

/** The motorcycle's window: from one side of the phone to the other, and melting into the page above and below. */
const WIDE = 0.86;
const TALLEST = 350;
/** Never more of a small phone than this: what it needs has to be seen under it. */
const OF_SCREEN = 0.41;
const PAGE = 18;

export function MotoStage(props: Omit<ComponentProps<typeof Turntable<MotoScene>>, 'height'>) {
  const { width, height } = useWindowDimensions();
  return (
    <View style={styles.window}>
      <Turntable {...props} height={Math.round(Math.min(TALLEST, width * WIDE, height * OF_SCREEN))} />
      <View pointerEvents="none" style={[styles.edge, styles.above]} />
      <View pointerEvents="none" style={[styles.edge, styles.below]} />
    </View>
  );
}

const styles = StyleSheet.create({
  window: { marginHorizontal: -PAGE },
  edge: { position: 'absolute', left: 0, right: 0 },
  above: { top: 0, height: 34, backgroundImage: 'linear-gradient(180deg, #04060A 0%, rgba(4,6,10,0) 100%)' },
  below: { bottom: 0, height: 58, backgroundImage: 'linear-gradient(0deg, #04060A 0%, rgba(4,6,10,0) 100%)' },
});
