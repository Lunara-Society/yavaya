import { ROXI_MEDIA, SCENE_ART, type RoxiClip, type RoxiMedia } from './assets.gen';

/**
 * The art the rebuilt interface is drawn with (assets/aether, made by the art
 * pipeline). Only files that existed when tools/aether/gen-assets.mjs last ran
 * are bundled; anything missing returns null and the scene falls back to its
 * gradient and light ribbons, or Roxi to her hologram.
 */
export const sceneArt = (id: string): number | null => SCENE_ART[id] ?? null;

/** The clip asked for, else her idle clip, else nothing. */
export function roxiMedia(clip: RoxiClip): RoxiMedia | null {
  return ROXI_MEDIA[clip] ?? ROXI_MEDIA.idle ?? null;
}

export const hasRoxiVideo = (): boolean => Object.values(ROXI_MEDIA).some((m) => m?.video !== undefined);

export type { RoxiClip };
