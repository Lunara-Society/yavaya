/**
 * Yavaya Studio's engines (docs/FILM-STUDIO.md).
 *
 * `yavaya` is the one there was before and stays as it was: our own 3D scenes,
 * filmed from the code (app-next/tools/studio). `muse-video-2` is Meta's Muse
 * Video 2, through Higgsfield's official API. Nothing here ever changes one
 * engine for another: a film says which one made it.
 *
 * Every limit below is the provider's own, read on 23 December 2026 on
 * https://open.higgsfield.ai/models/meta/muse-video-2.0/<mode>/api-reference.
 */
export const FILM_ENGINES = ['muse-video-2', 'yavaya'] as const;
export type FilmEngine = (typeof FILM_ENGINES)[number];

export const ASSET_KINDS = ['image', 'video', 'audio'] as const;
export type AssetKind = (typeof ASSET_KINDS)[number];

export const MUSE_ASPECTS = ['16:9', '9:16', '4:3', '3:4', '1:1', '21:9'] as const;
export type MuseAspect = (typeof MUSE_ASPECTS)[number];

export const MUSE = {
  seconds: { least: 4, most: 30, usual: 10 },
  promptMax: 32_000,
  /** The only size it makes. It always comes with its own sound. */
  resolution: '720p',
  /** Each video that goes in, and all of them together. */
  inputVideo: { leastSeconds: 4, mostSecondsTogether: 30 },
} as const;

type Takes = Readonly<Record<AssetKind, number>>;
export type MuseMode = 'text' | 'image' | 'references' | 'edit' | 'extend';

/**
 * What each way of using it asks for. Higgsfield has four addresses for it:
 * there is none for image to video, which is a reference to video whose first
 * reference is the picture. `source`: one video is what is worked on, and the
 * rest are references.
 */
export const MUSE_MODES: Readonly<Record<MuseMode, { path: string; takes: Takes; needs?: AssetKind | 'any'; source?: boolean; ownShape?: boolean }>> = {
  text: { path: 'meta/muse-video-2.0/text-to-video', takes: { image: 0, video: 0, audio: 0 } },
  image: { path: 'meta/muse-video-2.0/reference-to-video', takes: { image: 20, video: 0, audio: 5 }, needs: 'image' },
  references: { path: 'meta/muse-video-2.0/reference-to-video', takes: { image: 20, video: 5, audio: 5 }, needs: 'any' },
  edit: { path: 'meta/muse-video-2.0/edit', takes: { image: 20, video: 0, audio: 0 }, source: true },
  /** Only what comes after is returned, in the shape of the video it continues. */
  extend: { path: 'meta/muse-video-2.0/extend', takes: { image: 20, video: 5, audio: 5 }, source: true, ownShape: true },
};
export const MUSE_MODE_KEYS = Object.keys(MUSE_MODES) as MuseMode[];

/**
 * The other two that members' ads can be made with (config/film-plans.ts):
 * Muse makes 720p only, and the owner wants quality and size to be chosen.
 * Both take the photos under the same names as Muse.
 */
const AD_PATHS = {
  'wan-3.0': 'alibaba/wan-3.0/reference-to-video',
  'kling-4.0': 'kling-video/v4.0/reference-to-video',
} as const;
export type AdEngine = 'muse-video-2' | keyof typeof AD_PATHS;
/** The provider's address for a film. An engine that is not known stops here: one is never used in place of another. */
export function pathOf(film: { engine: string; mode: string }): string {
  const path = film.engine === 'muse-video-2' ? MUSE_MODES[film.mode as MuseMode]?.path : (AD_PATHS as Readonly<Record<string, string>>)[film.engine];
  if (!path) throw new Error(`No such film engine: ${film.engine}`);
  return path;
}

/** What Higgsfield takes as input (docs/concepts/file-uploads), and how long each file may be here. */
export const ASSET_TYPES: Readonly<Record<string, { kind: AssetKind; extension: string }>> = {
  'image/jpeg': { kind: 'image', extension: 'jpg' },
  'image/png': { kind: 'image', extension: 'png' },
  'image/webp': { kind: 'image', extension: 'webp' },
  'video/mp4': { kind: 'video', extension: 'mp4' },
  'audio/wav': { kind: 'audio', extension: 'wav' },
};

/** Where the balance is seen and filled: their API has no address that tells it. */
export const HIGGSFIELD_CONSOLE = 'https://open.higgsfield.ai';
