import { useCallback, useRef } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { failed } from '../alerts/health';
import { createHousesScene, type HouseLook } from '../engine/housesScene';
import type { Gl } from '../engine/kit';
import { Stage3D } from '../engine/Stage3D';
import { useStill } from '../hub/feel';
import { styles as kit } from '../hub/kit';
import { useTilt } from '../hub/senses';
import { useScene } from '../hub/useScene';

/** The street, live: a house for each person, its window lit when their sun is up. A page about one person shows theirs. */
const TALLEST = 290;
const PART = 0.7;

type Props = {
  homes: readonly HouseLook[];
  /** Less of the page than usual, where the picture only goes along with what is written. */
  part?: number;
  /** How many hugs left from here in this visit. Each one is a bird that flies to the first house. */
  hugs?: number;
};

export function Homes({ homes, part = PART, hugs = 0 }: Props) {
  const { width } = useWindowDimensions();
  const still = useStill();
  useTilt(true);
  const flown = useRef(0);
  const make = useCallback((gl: Gl, w: number, h: number) => createHousesScene(gl, w, h), []);
  const { scene, make: build, stir } = useScene(make, (street) => {
    street.show(homes);
    if (hugs === 0) return;
    // A picture that is made anew finds the last bird where it was.
    street.send(0, still || flown.current === hugs);
    flown.current = hugs;
  }, [JSON.stringify(homes), hugs]);
  const tall = Math.min(TALLEST, (width - 2 * kit.page.paddingHorizontal) * part);
  return <Stage3D make={build} scene={scene} stir={stir} still={still} active onFail={(error) => failed(error, 'houses')} style={{ height: tall }} fallback={<View style={styles.plain} />} />;
}

const styles = StyleSheet.create({ plain: { flex: 1, borderRadius: 18, backgroundColor: '#0B1322' } });
