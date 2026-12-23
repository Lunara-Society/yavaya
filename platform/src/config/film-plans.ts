import type { AdEngine } from './film-studio';

/**
 * Yavaya Studio for members (docs/STUDIO-PLANS.md): a video ad made from one's
 * own listing, paid with credits. The owner asked for it on 23 December 2026
 * and left the prices to us, "following Higgsfield's": the three monthly
 * prices are theirs (Starter 19, Plus 30 and Ultra 45 dollars, read that day on
 * higgsfield.ai/pricing). How many credits each one gives is ours: as many as
 * can be given without losing money.
 */

/**
 * CLOSED. Three things have to be true before anybody pays: the owner agreed
 * to these prices; one real film was made with his key; and Higgsfield said in
 * writing that members of Yavaya may pay for films made this way (their API
 * terms, 4.1 and 4.2, forbid reselling without it). While it is closed the
 * page exists for the owner alone, and no checkout can begin.
 */
export const FILM_SALES = { open: false } as const;

/** What one credit may cost us, in dollars. Every price below is built on it. */
export const USD_PER_CREDIT = 0.008;

/**
 * What an ad can be made with: a quality (which model) and a size. The owner's
 * rule of 23 December 2026: "credits usage shall depend on quality, length,
 * resolution". `usdPerSecond` is the provider's regular price for a film made
 * from photos, read that day on each model's own page; a sale is not counted
 * on. An ad that would cost more is not made on credits, and nobody is
 * charged: that is how a price that goes up there never becomes a loss here.
 *
 * Wan 3.0 Prime is not here: Higgsfield says that it is the same quality, only
 * faster, and a member would pay more for nothing that they can see.
 */
export type AdMake = { quality: 'saver' | 'muse' | 'high'; engine: AdEngine; resolution: '480p' | '720p' | '1080p'; usdPerSecond: number };
export const AD_MAKES = {
  'saver-480p': { quality: 'saver', engine: 'wan-3.0', resolution: '480p', usdPerSecond: 0.0375 },
  'saver-720p': { quality: 'saver', engine: 'wan-3.0', resolution: '720p', usdPerSecond: 0.075 },
  'saver-1080p': { quality: 'saver', engine: 'wan-3.0', resolution: '1080p', usdPerSecond: 0.15 },
  'muse-720p': { quality: 'muse', engine: 'muse-video-2', resolution: '720p', usdPerSecond: 0.08 },
  'high-720p': { quality: 'high', engine: 'kling-4.0', resolution: '720p', usdPerSecond: 0.1257 },
  'high-1080p': { quality: 'high', engine: 'kling-4.0', resolution: '1080p', usdPerSecond: 0.1879 },
} as const satisfies Record<string, AdMake>;
export type AdMakeKey = keyof typeof AD_MAKES;
export const AD_MAKE_KEYS = Object.keys(AD_MAKES) as AdMakeKey[];
/** The one that is chosen until somebody chooses, and that "enough for so many videos" is counted with. */
export const USUAL_MAKE: AdMakeKey = 'muse-720p';
export const makeKey = (value: unknown): AdMakeKey | undefined => AD_MAKE_KEYS.find((key) => key === value);

/** Whole credits, rounded up. The inner rounding is for 0.08 / 0.008, which is not quite 10 to a computer. */
export const creditsPerSecond = (make: AdMakeKey): number => Math.ceil(Number((AD_MAKES[make].usdPerSecond / USD_PER_CREDIT).toFixed(6)));
export const creditsFor = (seconds: number, make: AdMakeKey): number => seconds * creditsPerSecond(make);

export type FilmPlanKey = 'starter' | 'plus' | 'ultra';
export type FilmPlan = { key: FilmPlanKey; priceMinor: number; monthlyCredits: number };
/** From the smallest to the largest: moving up is at once, moving down waits for what was paid to end. */
export const FILM_PLANS: readonly FilmPlan[] = [
  { key: 'starter', priceMinor: 1_900, monthlyCredits: 1_500 },
  { key: 'plus', priceMinor: 3_000, monthlyCredits: 2_550 },
  { key: 'ultra', priceMinor: 4_500, monthlyCredits: 4_050 },
];
/** More credits, for who has a plan. */
export type FilmPack = { key: string; priceMinor: number; credits: number };
export const FILM_PACKS: readonly FilmPack[] = [
  { key: 'film_credits_600', priceMinor: 900, credits: 600 },
  { key: 'film_credits_1500', priceMinor: 2_000, credits: 1_500 },
];
export const FILM_CURRENCY = 'USD';
/** Months that bought credits stay usable. A plan's own are filled up again each month and do not add up, as in Higgsfield's. */
export const PACK_MONTHS = 12;

export const planOf = (key: unknown): FilmPlan | undefined => FILM_PLANS.find((plan) => plan.key === key);
export const rankOf = (key: FilmPlanKey): number => FILM_PLANS.findIndex((plan) => plan.key === key);

/** How long an ad may be. Fifteen seconds is what short videos hold a stranger for. */
export const AD_SECONDS = [6, 10, 15] as const;
export type AdSeconds = (typeof AD_SECONDS)[number];

/**
 * The scenes we write, so that the member does not have to. In English, for
 * the model. Each one keeps the thing as it is in the photos: an ad that shows
 * something better than what is sold is a lie. No words in the picture: the
 * model writes them wrong, and a wrong price is worse than none.
 */
const AS_IT_IS = 'Show exactly the object of the reference photos: same shape, colours, wear and marks. Do not improve, clean, repair or restyle it, and add no accessories. No people\'s faces. No text, letters, numbers, logos or captions anywhere in the picture. No speech. Natural sound only.';
export const AD_STYLES = {
  turn: { scene: 'A slow, steady camera moves around the object on a plain wooden table by a window in soft morning light, then comes close to its details, and ends still on the whole object.' },
  home: { scene: 'The object stands in a simple, warm Central American home in the late afternoon. The camera comes in slowly from the doorway, passes close by its details, and ends still on the whole object.' },
  street: { scene: 'The object stands in the shade of a tree on a quiet, colourful Central American street in the morning. The camera moves slowly in a half circle around it, comes close to its details, and ends still on the whole object.' },
} as const satisfies Record<string, { scene: string }>;
export type AdStyle = keyof typeof AD_STYLES;
export const AD_STYLE_KEYS = Object.keys(AD_STYLES) as AdStyle[];
/** Photos of the listing that the model sees. */
export const AD_PHOTOS_MAX = 6;

export function adPrompt(style: AdStyle, title: string): string {
  return `A vertical video advertisement for one second-hand or new object that a person sells to their neighbours. Its name, in Spanish, only so that you know what it is: "${title.replace(/["\n]/g, ' ')}". ${AD_STYLES[style].scene} ${AS_IT_IS}`;
}
