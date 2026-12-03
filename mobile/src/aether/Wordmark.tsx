import Svg, { Defs, Ellipse, LinearGradient, RadialGradient, Stop, Text as SvgText } from 'react-native-svg';
import { GOLD } from './ui';

/** Cinzel Bold (SIL OFL 1.1, assets/fonts): the closest free face to the logo's gold Roman capitals (REFERENCE_MATRIX §10). */
export const CINZEL = 'Cinzel_700Bold';

const WORD = 'YAVAYA.LAT';
/** Cinzel's capitals are about 0.78 em wide with this tracking: the drawing box follows the size. */
const WIDTH_PER_EM = 7.6;
const HEIGHT_PER_EM = 1.5;
const BASELINE = 0.72;
const TRACKING = 0.16;
const HALO_OPACITY = 0.28;
const EDGE_STROKE = 0.35;
const HALF = 0.5;
const DEFAULT_SIZE = 20;

/**
 * The wordmark "YAVAYA.LAT" in the logo's gold: a vertical gradient from its
 * highlight through its body to its shadow (#FAE172 → #F0920C → #973D05), with
 * a faint halo of light behind it. Real text to screen readers.
 */
export function Wordmark({ size = DEFAULT_SIZE, halo = true }: { size?: number; halo?: boolean }) {
  const width = size * WIDTH_PER_EM;
  const height = size * HEIGHT_PER_EM;
  return (
    <Svg width={width} height={height} accessibilityRole="header" accessibilityLabel="Yavaya.lat">
      <Defs>
        <LinearGradient id="wm-gold" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0.12" stopColor={GOLD.light} />
          <Stop offset="0.55" stopColor={GOLD.mid} />
          <Stop offset="0.95" stopColor={GOLD.deep} />
        </LinearGradient>
        <RadialGradient id="wm-halo" cx="0.5" cy="0.5" rx="0.5" ry="0.5">
          <Stop offset="0" stopColor={GOLD.mid} stopOpacity={HALO_OPACITY} />
          <Stop offset="1" stopColor={GOLD.mid} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      {halo ? <Ellipse cx={width * HALF} cy={height * HALF} rx={width * HALF} ry={height * HALF} fill="url(#wm-halo)" /> : null}
      <SvgText
        x={width * HALF}
        y={height * BASELINE}
        textAnchor="middle"
        fontFamily={CINZEL}
        fontSize={size}
        letterSpacing={size * TRACKING}
        fill="url(#wm-gold)"
        stroke={GOLD.light}
        strokeOpacity={EDGE_STROKE}
        strokeWidth={EDGE_STROKE}
      >
        {WORD}
      </SvgText>
    </Svg>
  );
}
