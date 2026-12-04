/* eslint-disable ts-patterns/no-magic-numbers -- a design-token table: the Nexus home's measures, each named once here (as in design/tokens.ts) */
import { GOLD, GLASS, INK } from '../aether/ui';

export { GOLD, GLASS, INK };

/** The Nexus home's measures (the owner's concept, image 1). */
export const NX = {
  side: 16,
  topBar: 50,
  logoGuardian: 64,
  logoWord: 138,
  bottomBar: 66,
  bottomGap: 8,
  tabs: 44,
  tabsGap: 10,
  /** Where the stage's usable space starts under the top bar and logo. */
  stageTop: 84,
  /** A portal's touch box and the label under its centre. */
  hitW: 96,
  hitH: 84,
  labelAt: 70,
  orb: 60,
  radius: 20,
  globe: 0.6,
  globeRight: 74,
  globeDown: 150,
  roxiCardW: 0.44,
  roxiCardShowMs: 7000,
  openMs: 480,
} as const;

/** Text over light: words lit from inside, and a shadow so they read over any scene. */
export const LABEL_SHADOW = { textShadowColor: 'rgba(0,0,0,0.95)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 6 } as const;
