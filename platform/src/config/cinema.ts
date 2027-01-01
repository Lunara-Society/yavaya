import { GUIDE_PUBLISHED, guideDuration, guideFiles, type GuideKey } from './guide';

/** Only already-published owned public films. Violeta has no public watch page by design. */
export const CINEMA_GUIDES = {
  mercadito: '/mercadito',
  servicios: '/services',
  trabajo: '/work',
  yavayago: '/yavayago',
  comunidad: '/community',
  santuario: '/sanctuary',
  animales: '/animals',
  confianza: '/trust',
} satisfies Partial<Record<GuideKey, string>>;
export type CinemaGuide = keyof typeof CINEMA_GUIDES;
export const CINEMA_KEYS = [...Object.keys(CINEMA_GUIDES) as CinemaGuide[], 'estudio'] as const;
export type CinemaKey = typeof CINEMA_KEYS[number];
export function isCinemaGuide(value: string): value is CinemaGuide {
  return Object.hasOwn(CINEMA_GUIDES, value);
}
export function isCinemaKey(value: string): value is CinemaKey {
  return value === 'estudio' || isCinemaGuide(value);
}
export function cinemaPath(key: CinemaKey) { return '/cine/' + key; }
export function cinemaFilm(key: CinemaKey) {
  if (key === 'estudio') {
    // Studio's public opening on 24 Dec 2026 is documented in docs/STUDIO-3D.md.
    return { content: '/estudio/muestra.mp4', poster: '/estudio/muestra.webp',
      duration: 'PT8S', published: '2026-12-24', district: '/estudio/3d' };
  }
  const files = guideFiles(key);
  return { content: files.hd, poster: files.poster, duration: guideDuration(key),
    published: GUIDE_PUBLISHED, district: CINEMA_GUIDES[key] };
}
