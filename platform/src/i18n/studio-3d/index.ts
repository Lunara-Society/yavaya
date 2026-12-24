import type { SetKey, ShapeKey, TintKey } from '@/config/studio-3d';
import type { Locale } from '@/i18n/config';
import { studioEn } from './en';
import { studioEs } from './es';

/** Everything that the 3D studio says (docs/STUDIO-3D.md). Only words, so that the page can hand them to the telephone. `{n}` and the like are filled in with `say`. */
export type StudioWords = {
  title: string;
  about: string;
  door: Record<'heading' | 'lead' | 'price' | 'month' | 'take' | 'enter' | 'soon' | 'store' | 'stop' | 'sets' | 'gets' | 'privacy' | 'needs' | 'sample' | 'terms', string> & { list: readonly string[] };
  back: Record<'paid' | 'returned' | 'cancelled' | 'failed', string>;
  pass: Record<'house' | 'until' | 'ends' | 'stop' | 'resume' | 'title', string>;
  checkout: string;
  sets: Record<SetKey, { name: string; line: string }>;
  tints: Record<TintKey, string>;
  shapes: Record<ShapeKey, { name: string; line: string }>;
  tunes: Record<'marimba' | 'guitarra' | 'noche' | 'none', string>;
  ui: Record<
    | 'scene' | 'photos' | 'photosOne' | 'photosMany' | 'addPhoto' | 'removePhoto' | 'fromListing' | 'fromListingNone' | 'words' | 'name' | 'nameHint' | 'line' | 'lineHint' | 'price' | 'priceHint' | 'contact' | 'contactHint'
    | 'style' | 'color' | 'shape' | 'length' | 'seconds' | 'sound' | 'music' | 'voice' | 'voiceHint' | 'record' | 'stopRecord' | 'recording' | 'again' | 'removeVoice' | 'voiceReady' | 'voiceNone' | 'voiceDenied' | 'play' | 'stopPlay' | 'moment'
    | 'make' | 'finish' | 'quick' | 'quickLine' | 'fine' | 'fineLine' | 'film' | 'photo' | 'making' | 'makingPhoto' | 'left' | 'leftLong' | 'measuring' | 'keepOpen' | 'cancel' | 'ready' | 'photoReady' | 'save' | 'share' | 'more' | 'oddSound'
    | 'loading' | 'tooOld' | 'broken' | 'retry' | 'badPhoto' | 'cannotFilm' | 'failed' | 'yours' | 'stage',
    string
  >;
};

const WORDS: Record<Locale, StudioWords> = { es: studioEs, en: studioEn };
export const studioWords = (locale: Locale): StudioWords => WORDS[locale] ?? studioEs;
/** A blank in a sentence. Matches "{n}" in "{n} segundos"; rejects "n". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%5C%7B%28%5Cw%2B%29%5C%7D */
const BLANK = /\{(\w+)\}/g;
export const say = (text: string, values: Record<string, string | number>): string => text.replace(BLANK, (all, key: string) => String(values[key] ?? all));
