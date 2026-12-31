import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { es } from '@/i18n/dictionaries/es';
import { en } from '@/i18n/dictionaries/en';
import { siteEs } from '@/i18n/site/es';
import { siteEn } from '@/i18n/site/en';

/**
 * How Yavaya talks (docs/VOICE.md). On 31 December 2026 the owner saw "El hogar digital de Centroamérica" in Google and
 * wrote: "Word like digital and AI makes people feel uncomfortable and don't wanna interact with it." So nothing that people
 * read says those words, and no page describes itself as a platform, an ecosystem or an infrastructure.
 *
 * Two things are not negotiable the other way: whoever talks to Roxi is told that she is a program and not a person, and the
 * privacy page names what it is that reads what they write.
 */
const NOT_HERE = [
  /(?<!\p{L})(digital(es|mente|ly)?|inteligencia artificial|artificial intelligence|ecosistemas?|ecosystems?|infraestructuras?|infrastructures?|plataformas?|platforms?|algoritmos?|algorithms?|chatbots?|hologr[aá]\w*|holograms?)(?!\p{L})/iu,
  /(?<!\p{L})(IA|AI)(?!\p{L})/u,
];
const has = (text: string): string | null => NOT_HERE.map((word) => word.exec(text)?.[0]).find(Boolean) ?? null;

/** Where one of those words is the honest or the only one. Each with its reason. */
const FILES_LEFT_OUT = [
  'site/', // walked below, page by page: the privacy page and the terms name things as they are
  'dictionaries/connect.ts', // for whoever already uses ChatGPT or Claude and wants to connect it
  'dictionaries/film-ads.ts', // a video made by a program has to be said to be one
  'dictionaries/film-studio.ts',
  'dictionaries/mind.ts', // the founder's own pages, and Cloudflare's button by its name
  'dictionaries/school.ts',
];
const LINES_LEFT_OUT = [
  /'roxi\.ui\.disclosure'/, // the small print of a conversation by voice names what ElevenLabs is
  /'?"?mirador\.feed\.ai/, // the label of a video that a program made
  /'play\.trials\.hint\.moving'/, // a platform that moves, in a game
  /\bwho: /, // "who are you?" gets the whole truth
  /\bprivate: /, // and so does "what do you do with my photo?"
  /delincuencia digital|digital record|digital: 'Digital'/, // the name of a paper of Costa Rica
];

const filesOf = (dir: string): string[] => readdirSync(dir).flatMap((name) => { const path = join(dir, name); return statSync(path).isDirectory() ? filesOf(path) : path.endsWith('.ts') ? [path] : []; });
/** What people read: without the comments, the imports and the names that a text has inside the code. */
const withoutComments = (code: string): string =>
  code.replace(/\/\*[\s\S]*?\*\//g, (found) => found.replace(/[^\n]/g, '')).replace(/^\s*\/\/.*$/gm, '').replace(/^import .*$/gm, '');
const withoutName = (line: string): string => line.replace(/(['"])[\w.]+\1:/g, ':');

describe('Yavaya talks like a neighbour', () => {
  it('uses none of the words that push people away, in any text of the site', () => {
    const found: string[] = [];
    for (const path of filesOf('src/i18n')) {
      if (FILES_LEFT_OUT.some((left) => path.includes(`i18n/${left}`))) continue;
      withoutComments(readFileSync(path, 'utf8')).split('\n').forEach((line, i) => {
        const word = has(withoutName(line));
        if (word && !LINES_LEFT_OUT.some((left) => left.test(line))) found.push(`${path}:${i + 1} "${word}" ${line.trim().slice(0, 140)}`);
      });
    }
    expect(found).toEqual([]);
  });

  it('nor in the public pages, except the two that are law', () => {
    const texts = (value: unknown, path: string): Array<[string, string]> => (typeof value === 'string' ? [[path, value]] : value && typeof value === 'object' ? Object.entries(value).flatMap(([key, inner]) => texts(inner, `${path}.${key}`)) : []);
    for (const [name, site] of [['es', siteEs], ['en', siteEn]] as const) {
      const { privacy: _privacy, terms: _terms, ...pages } = site.pages;
      const found = texts({ ...site, pages }, name).filter(([, text]) => has(text) && !/Es un programa, no una persona|She is a program, not a person/.test(text));
      expect(found).toEqual([]);
    }
  });

  it('nor in what is told to Google, to a shared link and to the telephone that installs it', () => {
    for (const path of ['src/app/page.tsx', 'src/app/manifest.ts', 'src/app/layout.tsx', 'src/ui/site/share-meta.ts']) {
      const texts = withoutComments(readFileSync(path, 'utf8')).match(/'[^'\n]{12,}'|"[^"\n]{12,}"/g) ?? [];
      expect(texts.filter((text) => has(text)), path).toEqual([]);
    }
  });

  it('fits whole in a result of Google', () => {
    for (const words of [es, en]) {
      expect(words['meta.title'].length).toBeLessThanOrEqual(60);
      expect(words['meta.description'].length).toBeGreaterThan(110);
      expect(words['meta.description'].length).toBeLessThanOrEqual(160);
    }
  });

  it('and still tells the truth about Roxi', () => {
    for (const [text, program, person] of [[es['roxi.ui.disclosure'], 'programa', 'no una persona'], [es['capability.roxi.detail'], 'programa', 'no una persona'], [en['roxi.ui.disclosure'], 'program', 'not a person'], [en['capability.roxi.detail'], 'program', 'not a person']] as const) {
      expect(text).toContain(program);
      expect(text).toContain(person);
    }
    expect(JSON.stringify(siteEs.pages.privacy)).toMatch(/inteligencia artificial/);
    expect(JSON.stringify(siteEn.pages.privacy)).toMatch(/artificial intelligence/);
  });
});
