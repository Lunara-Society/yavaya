import { describe, expect, it, vi } from 'vitest';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { CINEMA_KEYS, cinemaFilm, cinemaPath, isCinemaKey } from '@/config/cinema';
import { CRAWL_DISALLOWS, CRAWL_LANGUAGE_ALLOW, PRIVATE_CRAWL_PATHS, isKnownTestStore, searchAlternates, searchLanguagePaths } from '@/config/search-index';
import { createTranslator } from '@/i18n';

const { execute } = vi.hoisted(() => ({ execute: vi.fn(async (_query: unknown) => []) }));
vi.mock('@/server/db/client', () => ({ db: () => ({ execute }) }));
vi.mock('@/server/domains/platform/looks', () => ({ lookEnabled: async () => true }));

describe('public search surfaces', () => {
  it('uses one reciprocal canonical set, including for the root URL', () => {
    expect(searchLanguagePaths('/')).toEqual({ es: '/', en: '/?lang=en', 'x-default': '/' });
    expect(searchAlternates('/work/', 'en')).toEqual({canonical:'/work?lang=en', languages:{es:'/work',en:'/work?lang=en','x-default':'/work'}});
    expect(searchAlternates('/work', null).canonical).toBe('/work');
  });
  it('preserves exclusions for private routes even when they specify English', () => {
    expect(CRAWL_LANGUAGE_ALLOW).toBe('/*?lang=en$');
    for (const prefix of PRIVATE_CRAWL_PATHS) {
      expect(CRAWL_DISALLOWS).toContain(prefix);
      expect(CRAWL_DISALLOWS).toContain(prefix + '*?lang=en$');
    }
    expect(CRAWL_DISALLOWS).toContain('/violeta');
    expect(isCinemaKey('violeta')).toBe(false);
    expect(isCinemaKey('private')).toBe(false);
  });
  it('has a translated, public poster and known film for each watch page', () => {
    expect(CINEMA_KEYS).toHaveLength(9);
    for (const key of CINEMA_KEYS) {
      const film = cinemaFilm(key);
      expect(existsSync(join(__dirname, '../../public', film.poster))).toBe(true);
      for (const locale of ['es', 'en'] as const) {
        const t = createTranslator(locale);
        expect(t(`cinema.${key}.title`)).not.toContain('cinema.');
        expect(t(`cinema.${key}.description`).length).toBeGreaterThan(40);
      }
    }
  });
  it('does not promote the known test store as a genuine merchant', () => {
    expect(isKnownTestStore('2AAC4916-8F95-4CCD-8B8B-EE2EB09D7734')).toBe(true);
    expect(isKnownTestStore('another-store')).toBe(false);
  });
  it('emits unique sitemap locations, reciprocal hreflang and videos only on watch pages', async () => {
    const { default: sitemap } = await import('@/app/sitemap');
    const entries = await sitemap();
    const map = new Map(entries.map(entry => [new URL(entry.url).pathname + new URL(entry.url).search, entry]));
    expect(map.size).toBe(entries.length);
    for (const path of ['/', '/cine', '/mercadito/about', '/work', '/cerca', '/guia', ...CINEMA_KEYS.map(cinemaPath)]) {
      const paths = searchLanguagePaths(path);
      for (const locale of ['es', 'en'] as const) {
        const entry = map.get(paths[locale]);
        expect(entry, path).toBeDefined();
        expect(entry?.alternates?.languages?.es).toBe(map.get(paths.es)?.url);
        expect(entry?.alternates?.languages?.en).toBe(map.get(paths.en)?.url);
      }
    }
    expect(entries.some(entry => new URL(entry.url).pathname.startsWith('/violeta'))).toBe(false);
    expect(entries.filter(entry => entry.videos?.length)).toHaveLength(20);
    expect(entries.filter(entry => entry.videos?.length).every(entry => /^\/(guia|cine\/[^/]+)$/.test(new URL(entry.url).pathname))).toBe(true);
  });
});
