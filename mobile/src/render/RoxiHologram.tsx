/* eslint-disable ts-patterns/no-magic-numbers -- a small table of body-language strengths per state, and the projector glow's proportions */
import { Canvas, Group, ImageShader, Oval, RadialGradient, Shader, Vertices, useClock, useImage, vec } from '@shopify/react-native-skia';
import { useMemo } from 'react';
import { Image, View } from 'react-native';
import { useDerivedValue, type SharedValue } from 'react-native-reanimated';
import { FX } from './effects';
import { ROXI_ART } from '../nexus/art';
import { INDICES, PHOTO, TEX, deform, poseAt, type Pose } from '../nexus/roxiPuppet';
import { rgb01 } from '../design/tokens';

/** Her definitive photograph's proportions (the same picture as the home: 646 × 2048). */
export const ROXI_ASPECT = PHOTO.w / PHOTO.h;
const GOLD = rgb01('#E7B45A');

/**
 * Roxi on her own screen (and at the start), exactly as she is on the home:
 * her definitive photograph, never a drawing of her (owner's direction: her
 * appearance stays the same; she moves). The photograph is bent by the same
 * mesh as on the home (nexus/roxiPuppet.ts), driven here by what she is doing:
 * resting she breathes; listening she tilts her head toward you; thinking she
 * looks aside; speaking her head moves with her real voice (`level`). `form`
 * builds her from light on arrival. A soft projector glow under her feet
 * brightens as she speaks. `tilt` is accepted for older callers and ignored.
 */
export function RoxiHologram({ width, height, figureHeight, top, level, state, form }: {
  width: number;
  height: number;
  figureHeight: number;
  top: number;
  level: SharedValue<number>;
  state: SharedValue<number>;
  form: SharedValue<number>;
  tilt?: SharedValue<{ x: number; y: number }>;
}) {
  const figure = useImage(ROXI_ART);
  const clock = useClock();
  const fw = figureHeight * ROXI_ASPECT;
  const box = { x: (width - fw) / 2, y: top, width: fw, height: figureHeight };
  const w0 = figure?.width() ?? PHOTO.w;
  const h0 = figure?.height() ?? PHOTO.h;
  const textures = useMemo(() => TEX.map((t) => ({ x: (t.x * w0) / PHOTO.w, y: (t.y * h0) / PHOTO.h })), [w0, h0]);
  const vertices = useDerivedValue(() => {
    const t = clock.value / 1000;
    const s = state.value;
    const v = level.value;
    const base = poseAt(t, { look: s === 2 ? -0.35 : 0, nodAt: -100, engage: s === 0 ? 0 : 1 }, false);
    const pose: Pose = {
      ...base,
      sway: base.sway * 0.6,
      tilt: base.tilt + (s === 1 ? 0.55 : 0) + (s === 2 ? -0.2 : 0),
      // Speaking: the head follows the rhythm of her real voice, a little.
      nod: s === 3 ? Math.min(1, v * 1.6) * (0.5 + 0.5 * Math.sin(t * 7.5)) * 0.55 : base.nod,
      turn: base.turn + (s === 3 ? Math.sin(t * 1.3) * 0.25 : 0),
    };
    const sx = box.width / PHOTO.w;
    const sy = box.height / PHOTO.h;
    return deform(pose).map((p) => ({ x: box.x + p.x * sx, y: box.y + p.y * sy }));
  });
  const uniforms = useDerivedValue(() => ({
    size: [w0, h0],
    time: clock.value / 1000,
    rimColor: GOLD,
    rim: 0.6 + level.value * 0.6,
    materialize: form.value,
    mirror: 0,
  }));
  const glow = useDerivedValue(() => 0.35 + Math.min(1, level.value * 1.4) * 0.5);
  const floorY = box.y + box.height;
  if (!FX.nexusRoxi || !figure) {
    return (
      <View style={{ width, height }} pointerEvents="none">
        <Image source={ROXI_ART} style={{ position: 'absolute', left: box.x, top: box.y, width: box.width, height: box.height }} resizeMode="contain" />
      </View>
    );
  }
  return (
    <Canvas style={{ width, height }} pointerEvents="none">
      <Group opacity={glow}>
        <Oval x={width / 2 - fw * 0.9} y={floorY - fw * 0.12} width={fw * 1.8} height={fw * 0.28}>
          <RadialGradient c={vec(width / 2, floorY + fw * 0.02)} r={fw * 0.9} colors={['rgba(240,190,100,0.55)', 'rgba(240,190,100,0.12)', 'rgba(0,0,0,0)']} positions={[0, 0.45, 1]} />
        </Oval>
      </Group>
      <Vertices vertices={vertices} textures={textures} indices={INDICES as number[]} mode="triangles">
        <Shader source={FX.nexusRoxi} uniforms={uniforms}>
          <ImageShader image={figure} fit="fill" rect={{ x: 0, y: 0, width: w0, height: h0 }} />
        </Shader>
      </Vertices>
    </Canvas>
  );
}
