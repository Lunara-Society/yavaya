import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { failed } from '../alerts/health';
import { createCompassScene, RADIUS, SIGNS_AT } from '../engine/compassScene';
import { Stage3D } from '../engine/Stage3D';
import { tick, useStill } from '../hub/feel';
import { Icon } from '../hub/icons';
import { useScene } from '../hub/useScene';
import { ASK } from '../words/ask';
import { DISTRICTS } from '../words/hubs';
import { RING } from './ring';

/** The gold compass with the districts' signs engraved around it. The needle swings to one; where it points, the sign is lit. */
const SIGN = 0.082;
const TOUCH = 2;

export function Compass({ size, district, sure, felt }: { size: number; district: string | null; sure: number; /** Felt in the hand when it points somewhere new. */ felt: boolean }) {
  const still = useStill();
  const at = RING.findIndex((place) => place.district === district);
  const { scene, make, stir } = useScene(createCompassScene, (compass) => { if (at >= 0) compass.point(at / RING.length, sure); }, [at, sure]);
  const last = useRef(at);
  useEffect(() => { if (last.current !== at && at >= 0 && felt) tick(); last.current = at; }, [at, felt]);
  const away = size * RADIUS * SIGNS_AT;
  const side = Math.round(size * SIGN);
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={ASK.compass(DISTRICTS[RING[at]?.district ?? '']?.title ?? '')} style={{ width: size, height: size, alignSelf: 'center' }}>
      <Stage3D make={make} scene={scene} active still={still} stir={stir} onFail={(error) => failed(error, 'compass')} style={StyleSheet.absoluteFill} />
      {RING.map(({ district: place, icon }, i) => {
        const turn = (i / RING.length) * Math.PI * 2;
        const lit = i === at && sure > 0;
        return (
          <View key={place} pointerEvents="none" style={[styles.sign, { left: size / 2 + Math.sin(turn) * away - side / 2 - TOUCH, top: size / 2 - Math.cos(turn) * away - side / 2 - TOUCH }]}>
            <Icon name={icon} size={side} tint={lit ? '#FFE7B8' : 'rgba(221,187,121,0.62)'} weight={lit ? 2 : 1.6} />
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({ sign: { position: 'absolute', padding: TOUCH } });
