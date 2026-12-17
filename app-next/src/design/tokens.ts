/**
 * The new app's few tokens. Black stage, champagne-gold metal for the brand and the one
 * button, cool light text (DESIGN_STANDARD.md). The new Roxi is black and gold (AX-D086),
 * so the old violet "Roxi presence" colour is gone.
 */
export const color = {
  void: '#000000',
  text: '#ECEFF6',
  textSecondary: 'rgba(236,239,246,0.66)',
  metal: '#C9A96E',
  metalSoft: 'rgba(201,169,110,0.32)',
  glass: 'rgba(14,17,26,0.78)',
  hairline: 'rgba(200,214,255,0.12)',
} as const;

export const space = { 1: 4, 2: 8, 3: 12, 4: 16, 5: 24, 6: 32, 7: 48 } as const;
/** Type sizes (sp): status text, the Roxi button's word, pill buttons. */
export const type = { status: 16, statusLine: 22, button: 18, pill: 15 } as const;

export const radius = { panel: 18, pill: 999 } as const;

/** The Roxi button: large enough for a thumb on any phone. */
export const BUTTON_SIZE = 72;
export const BUTTON_RADIUS = BUTTON_SIZE / 2;

/** Roxi's clips are 9:16, the shape of a phone held upright. */
export const CLIP_ASPECT = 9 / 16;

export const timing = {
  /** How long she stays after her greeting when the member does not talk to her. */
  greetingStayMs: 4000,
  /** The fade from wherever her idle loop is into her disappear clip (tools/roxi-video/README.md). */
  leaveFadeMs: 300,
} as const;

/**
 * "Continuar con Google", drawn to Google's dark-theme button spec
 * (developers.google.com/identity/branding-guidelines, read 17 Dec 2026): fill #131314,
 * 1 px #8E918F stroke, #E3E3E3 text at 14/20 medium, a 20 px "G" with 12 px before it and
 * 10 px after it, 12 px after the text. These are Google's colours, not ours: do not restyle.
 */
export const google = {
  fill: '#131314',
  stroke: '#8E918F',
  text: '#E3E3E3',
  height: 40,
  logo: 20,
  padStart: 12,
  logoGap: 10,
  padEnd: 12,
  fontSize: 14,
  lineHeight: 20,
} as const;
