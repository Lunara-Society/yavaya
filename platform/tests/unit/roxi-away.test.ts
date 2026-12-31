import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { madeOf } from '@/ui/keep-pages';
import { answerAway } from '@/ui/roxi/away';

/** Roxi without signal (docs/roxi/AWAY.md): the same exact part, on the telephone. */
const here = { locale: 'es' as const, timeZone: 'America/Managua', now: new Date('2026-12-25T18:00:00Z') };

describe('Roxi without signal', () => {
  it('gives the numbers of the country, and no button that leads to a page she does not have', () => {
    const { reply } = answerAway(['se está quemando mi casa en Nicaragua'], here);
    expect(reply.phones?.map(({ number }) => number)).toEqual(expect.arrayContaining(['115']));
    expect(reply.links).toEqual([]);
  });
  it('works things out, and remembers what was said before', () => {
    expect(answerAway(['¿cuánto me toca de aguinaldo?', 'gano 9000 al mes', 'en Nicaragua', 'desde enero de 2020'], here).reply.sum?.answer.headline).toContain('C$');
    expect(answerAway(['25 por 14'], here).reply.lines[0]).toContain('350');
  });
  it('does not make up what has to be looked up, and offers it for later', () => {
    for (const text of ['busca una moto en León', '¿a cuánto está el arroz en Nicaragua?', 'recuérdame tomar agua a las 5', '¿cuánto vendí hoy?']) expect(answerAway([text], here), text).toMatchObject({ waits: true, reply: { lines: [expect.stringContaining('no hay señal')] } });
    expect(answerAway(['¿qué dice?'], { ...here, photo: true })).toMatchObject({ waits: true });
  });
  it('sends the list to its page, which works without signal', () => {
    expect(answerAway(['apunta arroz y queso en mi lista'], here).reply.links).toEqual([expect.objectContaining({ href: '/roxi/lista' })]);
  });
  it('does not take part in what her brain had answered', () => {
    expect(answerAway([{ text: 'escríbeme un poema', said: 'Un poema…' }, '25 por 14'], here).reply.lines[0]).toContain('350');
  });
  it('is kept whole: a file whose name was cut in two by the way the page arrives is not asked for by half of it', () => {
    // Seen on 31 December 2026: the piece ended in "c8.cs", that file is not there, and nothing was kept.
    const page = '<link href="/_next/static/css/ebe025d0d42a90c8.css"><script>push([1,"\\"/_next/static/css/ebe025d0d42a90c8.cs"])</script><script>push([1,"s\\",\\"/_next/static/chunks/12-ab.js\\""])</script>';
    expect(madeOf(page)).toEqual(['/_next/static/css/ebe025d0d42a90c8.css', '/_next/static/chunks/12-ab.js']);
  });
  it('is made of nothing that lives on the server', () => {
    // A database behind any of these would break the page that carries them.
    const seen = new Set<string>();
    const look = (file: string) => {
      if (seen.has(file)) return;
      seen.add(file);
      const text = readFileSync(file, 'utf8');
      expect(text, file).not.toMatch(/^import 'server-only'/m);
      for (const [, name] of text.matchAll(/^import (?!type )[^;]*? from '(\.[^']+|@\/[^']+)'/gm)) {
        const base = name!.startsWith('@/') ? `src/${name!.slice(2)}` : new URL(name!, `file:///${file}`).pathname.slice(1);
        const found = [`${base}.ts`, `${base}.tsx`, `${base}/index.ts`, base].find((one) => { try { readFileSync(one); return true; } catch { return false; } });
        if (found && !found.endsWith('.json')) look(found);
      }
    };
    look('src/ui/roxi/away.ts');
    expect(seen.size).toBeGreaterThan(20);
  });
});
