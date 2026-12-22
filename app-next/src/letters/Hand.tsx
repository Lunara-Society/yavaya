import { useMemo } from 'react';
import Svg, { Path } from 'react-native-svg';
import { ink } from '../hub/material';
import { PICTURES, type PictureName } from './pictures';
import { shapeOf } from './shapes';

/** Letters as a hand writes them, the same ones that are cut in the stone: whoever learns sees one "a", not three. */
const BETWEEN = 0.42;
const SPACE = 0.6;
const AROUND = 0.2;
/** From under a "g" to over an "Á". Every word is drawn on the same line, so words side by side stand level. */
const LOWEST = -0.95;
const HIGHEST = 2.1;
const ONE = 100;

/** `height` is that of the whole line, with what hangs and what stands tall. */
export function Hand({ text, height, tint = ink.title, weight = 0.17 }: { text: string; height: number; tint?: string; weight?: number }) {
  const { path, wide } = useMemo(() => {
    const line = [...text].reduce<{ at: number; path: string }>(({ at, path: before }, letter) => {
      const found = shapeOf(letter);
      if (!found) return { at: at + SPACE, path: before };
      const strokes = found.strokes.map((stroke) => stroke.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${((at + x) * ONE).toFixed(1)} ${((HIGHEST - y) * ONE).toFixed(1)}`).join(''));
      return { at: at + found.wide + BETWEEN, path: before + strokes.join('') };
    }, { at: AROUND, path: '' });
    return { path: line.path, wide: line.at - BETWEEN + AROUND };
  }, [text]);
  const tall = HIGHEST - LOWEST;
  return (
    <Svg width={(height * wide) / tall} height={height} viewBox={`0 0 ${wide * ONE} ${tall * ONE}`}>
      <Path d={path} fill="none" stroke={tint} strokeWidth={weight * ONE} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function Picture({ name, size, tint = ink.gold, weight = 1.7 }: { name: PictureName; size: number; tint?: string; weight?: number }) {
  return (
    <Svg width={size} height={size} viewBox="-1 -1 50 50">
      <Path d={PICTURES[name]} fill="none" stroke={tint} strokeWidth={weight} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}
