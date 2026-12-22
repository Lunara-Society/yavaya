import type { TextStyle, ViewStyle } from 'react-native';
import { color } from '../design/tokens';

/**
 * The hubs' materials: obsidian lit from the upper left, and polished gold used only where a hand
 * goes or where light would catch an edge (docs/aether/DESIGN_STANDARD.md, sections 6 and 7). Depth
 * comes from one lit edge, one dark edge and the shadow underneath, never from a glow.
 */
export const gradient = (css: string): ViewStyle => ({ backgroundImage: css });

export const ink = {
  title: '#F5E4C1',
  text: color.text,
  soft: 'rgba(226,231,242,0.72)',
  gold: '#DDBB79',
  onGold: '#1A1206',
  line: 'rgba(233,207,150,0.16)',
  ember: '#F0A08C',
} as const;

export const obsidian: ViewStyle = {
  backgroundColor: '#0D1017',
  ...gradient('linear-gradient(157deg, #1D222D 0%, #12161F 30%, #0A0C12 72%, #0C0F15 100%)'),
  borderRadius: 22,
  boxShadow: 'inset 0 1px 0 rgba(255,231,186,0.22), inset 1px 0 0 rgba(255,231,186,0.06), inset 0 -1px 0 rgba(0,0,0,0.75), 0 18px 30px rgba(0,0,0,0.5)',
};

/** A place cut into the slab, where the member writes: dark above, lit below. */
export const recess: ViewStyle = {
  backgroundColor: '#07090D',
  borderRadius: 16,
  boxShadow: 'inset 0 2px 6px rgba(0,0,0,0.85), inset 0 0 0 1px rgba(233,207,150,0.13), inset 0 -1px 0 rgba(255,231,186,0.16)',
};

export const gold: ViewStyle = {
  backgroundColor: '#CFA861',
  ...gradient('linear-gradient(176deg, #F8E8BF 0%, #E2BF7C 26%, #C2954A 58%, #A97C36 80%, #D2AC67 100%)'),
  borderRadius: 18,
  boxShadow: 'inset 0 1px 0 rgba(255,250,232,0.85), inset 0 -1px 0 rgba(84,54,12,0.65), 0 12px 20px rgba(0,0,0,0.55)',
};

/** Smoked glass laid over something that keeps moving underneath. */
export const smoked: ViewStyle = {
  backgroundColor: 'rgba(9,12,18,0.78)',
  borderRadius: 18,
  boxShadow: 'inset 0 1px 0 rgba(255,231,186,0.18), 0 10px 18px rgba(0,0,0,0.45)',
};

/** The light that crosses a slab, as a softbox would: wide, warm and faint. */
export const sheen: ViewStyle = gradient('linear-gradient(102deg, rgba(255,232,188,0) 0%, rgba(255,232,188,0.055) 42%, rgba(255,240,212,0.12) 50%, rgba(255,232,188,0.045) 58%, rgba(255,232,188,0) 100%)');

export const words = {
  title: { fontFamily: 'serif', fontSize: 31, lineHeight: 37, color: ink.title, letterSpacing: 0.2 },
  heading: { fontFamily: 'serif', fontSize: 21, lineHeight: 27, color: ink.title },
  body: { fontSize: 16, lineHeight: 23, color: ink.text },
  soft: { fontSize: 15, lineHeight: 21, color: ink.soft },
  label: { fontSize: 14, lineHeight: 19, color: ink.soft },
  number: { fontSize: 46, lineHeight: 52, color: ink.title, fontVariant: ['tabular-nums'], fontWeight: '300' },
} satisfies Record<string, TextStyle>;

export const gap = 16;
