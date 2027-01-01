import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { en } from '@/i18n/dictionaries/en';
import { es } from '@/i18n/dictionaries/es';
import { isFrontPage } from '@/ui/site/front-page';
import { BOARD_COLOUR, EVERYDAY, HOUSES, houseOf, ON_HOME, PAGE_WALL } from '@/ui/plaza/houses';

/**
 * "La plaza" (docs/LOOK.md): what can be checked without opening a page. What needs one (what a thumb touches, what fits a
 * telephone, letters over a picture) is measured by tests/look/standard.cjs.
 */
const ROOT = join(__dirname, '..', '..');
const CSS = readFileSync(join(ROOT, 'src/ui/plaza/plaza.css'), 'utf8');
const PICTURES = join(ROOT, 'public/calle');
const INK = '#1d1813';

function light(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}
function contrast(a: string, b: string): number {
  const [hi, lo] = [light(a), light(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}
/** The colours that a rule of plaza.css writes, by name. */
function colours(selector: string): Record<string, string> {
  const at = CSS.indexOf(`\n${selector} {`);
  if (at < 0) throw new Error(`no rule for ${selector}`);
  return Object.fromEntries([...CSS.slice(at, CSS.indexOf('}', at)).matchAll(/--([a-z0-9-]+):\s*(#[0-9a-f]{6})\b/g)].map((one) => [one[1]!, one[2]!]));
}
const DAY = colours('html:root[data-look="plaza"]');
const NIGHT = { ...DAY, ...colours('html:root[data-look="plaza"][data-theme="dark"]') };

describe('the letters of the plaza', () => {
  it.each([['by day', DAY], ['by night', NIGHT]] as const)('read on every paper %s', (_, c) => {
    for (const paper of [c.bg!, c['bg-deep']!, c.surface!, c['surface-2']!]) {
      expect(contrast(c.text!, paper)).toBeGreaterThanOrEqual(7);
      for (const letters of [c['text-2']!, c['text-3']!, c.accent!]) expect(contrast(letters, paper), `${letters} on ${paper}`).toBeGreaterThanOrEqual(4.5);
    }
    expect(contrast(c['go-ink']!, c.go!)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(c['accent-ink']!, c.accent!)).toBeGreaterThanOrEqual(4.5);
  });

  it.each(HOUSES)('read on the house of $key', ({ sign, wall, night }) => {
    // On its board in the sun, on its buttons, as links on white and on cream; dark letters on its wall; and its colour by night.
    expect(contrast(sign, BOARD_COLOUR)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(sign, '#ffffff')).toBeGreaterThanOrEqual(4.5);
    expect(contrast(sign, DAY['surface-2']!)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(INK, wall)).toBeGreaterThanOrEqual(4.5);
    for (const paper of [NIGHT.bg!, NIGHT.surface!, NIGHT['surface-2']!]) expect(contrast(night, paper)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(NIGHT['accent-ink']!, night)).toBeGreaterThanOrEqual(4.5);
  });

  it('are the ones of its name, and its own', () => {
    for (const file of ['calistoga.woff2', 'yavaya.woff2', 'LICENSE-calistoga.txt']) expect(existsSync(join(ROOT, 'public/fonts', file)), file).toBe(true);
    expect(statSync(join(ROOT, 'public/fonts/yavaya.woff2')).size).toBeLessThan(4_000);
  });
});

describe('the street', () => {
  it('has every picture of every house, by day and by night, in both kinds of file', () => {
    const missing: string[] = [];
    const wants = (name: string) => ['avif', 'webp'].forEach((kind) => { if (!existsSync(join(PICTURES, `${name}.${kind}`))) missing.push(`${name}.${kind}`); });
    for (const { key } of HOUSES) for (const part of ['', '-in', '-w', '-m']) for (const hour of ['', '-n']) wants(`${key}${part}${hour}`);
    for (const { key } of EVERYDAY) wants(`cosas/${key}`);
    ['cielo', 'volcan', 'fila', 'fila-n', 'ventana', 'ventana-n', 'ventana-m', 'ventana-m-n'].forEach(wants);
    expect(missing).toEqual([]);
  });

  it('does not weigh on a telephone with little signal', () => {
    const kb = (name: string) => statSync(join(PICTURES, `${name}.avif`)).size / 1024;
    // The wall that opens a district is the largest thing of its first screen; a house and a thing come several at a time.
    for (const { key } of HOUSES) { expect(kb(`${key}-m`), key).toBeLessThan(60); expect(kb(key), key).toBeLessThan(48); }
    for (const { key } of EVERYDAY) expect(kb(`cosas/${key}`), key).toBeLessThan(16);
  });

  it('has a door for each district, once, and every door leads somewhere', () => {
    expect(new Set(HOUSES.map((one) => one.key)).size).toBe(15);
    expect(new Set(HOUSES.map((one) => one.sign)).size).toBe(15);
    for (const { href } of [...HOUSES, ...EVERYDAY]) expect(existsSync(join(ROOT, 'src/app', href, 'page.tsx')), href).toBe(true);
    expect(houseOf('works')?.key).toBe('work');
    expect(houseOf(undefined)).toBeUndefined();
    for (const key of Object.values(PAGE_WALL)) expect(houseOf(key)?.key).toBe(key);
  });

  it('shows whole rows of things: of three on a telephone, of six on a computer', () => {
    expect(ON_HOME % 6).toBe(0);
    expect(EVERYDAY.length).toBeGreaterThanOrEqual(ON_HOME);
    for (const { key } of EVERYDAY) for (const words of [es, en]) expect((words as Record<string, string>)[`plaza.everyday.${key}`], key).toBeTruthy();
  });
});

describe('its rules', () => {
  it('stop being true at once when the owner turns the look off', () => {
    // Every rule that touches something outside the plaza's own pieces (.pz…) begins at the look.
    const all = [CSS, ...['pages.css', 'trade.css'].map((file) => readFileSync(join(ROOT, 'src/ui/plaza', file), 'utf8'))].join('\n').replace(/\/\*[\s\S]*?\*\//g, '');
    /** The commas between selectors, and not the ones inside :is(…). */
    const each = (list: string) => { const parts = ['']; let deep = 0; for (const letter of list) { if (letter === '(') deep += 1; if (letter === ')') deep -= 1; if (letter === ',' && deep === 0) parts.push(''); else parts[parts.length - 1] += letter; } return parts; };
    const loose = [...all.matchAll(/(?<=^|[}{;])\s*([^{};]*)\{/g)].flatMap((one) => each(one[1]!)).map((one) => one.trim()).filter((one) => one && !/^(@|from|to|\d)/.test(one) && !/data-look="plaza"/.test(one) && !/\.pz\b|\.pz-/.test(one));
    expect(all.match(/data-look="plaza"/g)!.length).toBeGreaterThan(80);
    expect(loose).toEqual([]);
  });

  it('draw nothing that the standard forbids: no glass, no glow, nothing that moves without end', () => {
    const all = ['plaza.css', 'pages.css', 'street.css', 'trade.css'].map((file) => readFileSync(join(ROOT, 'src/ui/plaza', file), 'utf8')).join('\n');
    expect(all).not.toMatch(/backdrop-filter:(?!\s*none)/);
    expect(all).not.toMatch(/animation[^;]*infinite/);
    expect(all).not.toMatch(/filter:\s*drop-shadow/);
  });
});

describe('the painted wall of a district', () => {
  it('is there for whoever comes by a link that Facebook, an advert or our own app wrote on', () => {
    expect(isFrontPage({})).toBe(true);
    for (const word of ['fbclid', 'igsh', 'gclid', 'srsltid', 'ttclid', 'utm_source', 'utm_campaign', 'tienda']) expect(isFrontPage({ [word]: 'x' }), word).toBe(true);
    expect(isFrontPage({ fbclid: 'x', utm_medium: 'y' })).toBe(true);
  });

  it('gives its place to what somebody searched for', () => {
    for (const word of ['q', 'place', 'category', 'page', 'cat', 'species']) expect(isFrontPage({ [word]: 'x' }), word).toBe(false);
    expect(isFrontPage({ q: 'refri', fbclid: 'x' })).toBe(false);
  });
});
