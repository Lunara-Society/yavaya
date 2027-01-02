#!/usr/bin/env node
/**
 * Fails the build when a page's JavaScript or the stylesheets outgrow their
 * budget. Most of the people Yavaya is for are on inexpensive Android phones
 * and mobile data; weight that creeps in one harmless-looking import at a
 * time is how a site gets slow without anyone deciding it should.
 *
 * Measured after `next build`, compressed the way a browser receives it. A
 * page counts everything it loads on arrival: the root layout, the error
 * boundary and the page itself. When this fails, find what grew before
 * raising the number; when it truly has to grow, raise it here in the same
 * change and say why in the commit.
 *
 * October 2026, when this was written: pages 103–117 KB, styles 48 KB.
 *
 * Styles are measured per page too, since 24 October 2026: each district now
 * loads a small stylesheet of its own (app/<district>/barrio.css, through its
 * layout), and adding up seven files that no page ever loads together
 * measured nothing anyone downloads. A page counts the root layout's styles,
 * every layout above it, and its own.
 *
 * 31 October 2026, 135 → 137 KB: the profile Studio (/account/profile, the
 * heaviest page) grew by about 1.5 KB for the checks that stop an old version
 * of a profile from coming back — asking the server which version is current
 * when the page returns to view, one write at a time, a retry, and a status
 * line that follows the write. Its labels already come from the server and
 * its gallery already loads on demand; nothing lighter does the same job.
 *
 * 7 November 2026, 137 → 138 KB: about 0.1 KB in two shared pieces, both
 * fixes from the owner's error report: Roxi's button re-reads its labels when
 * the member changes language (it kept Spanish on English pages), and Enter
 * in a town box no longer sends a half-filled form. The heaviest page sits at
 * 137.0; the extra kilobyte is headroom, not a licence.
 *
 * 20 November 2026, 138 → 139 KB: the heaviest page (/account/profile) reached
 * 137.95 KB here and a few bytes over 138 in the production build, which
 * inlines its own settings, so six deploys in a row stopped at this check.
 * What grew in the code every page shares: Roxi's launcher showing the Halo,
 * her new face (the owner's choice). The camera buttons' photo handoff was
 * moved out of that shared code into her panel, and the launcher's image lost
 * its redundant attributes, before raising anything. Headroom again, not a
 * licence.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';

const BUDGET = {
  /** Compressed JavaScript any one page loads on arrival. */
  pageJsKb: 139,
  /** Compressed CSS any one page loads on arrival. */
  cssKb: 60,
};

const next = path.join(process.cwd(), '.next');
const pages = JSON.parse(readFileSync(path.join(next, 'app-build-manifest.json'), 'utf8')).pages;

const sizes = new Map();
const kb = (file) => {
  if (!sizes.has(file)) sizes.set(file, gzipSync(readFileSync(path.join(next, file)), { level: 9 }).length / 1024);
  return sizes.get(file);
};

const shell = new Set([...(pages['/layout'] ?? []), ...(pages['/error'] ?? [])]);
const failures = [];
let heaviest = { route: '', kb: 0 };
for (const [route, files] of Object.entries(pages)) {
  if (!route.endsWith('/page')) continue;
  const total = [...new Set([...shell, ...files])].filter((f) => f.endsWith('.js')).reduce((sum, f) => sum + kb(f), 0);
  if (total > heaviest.kb) heaviest = { route, kb: total };
  if (total > BUDGET.pageJsKb) failures.push(`${route}: ${total.toFixed(1)} KB of JavaScript (budget ${BUDGET.pageJsKb} KB)`);
}

/** `/a/b/page` → its own entry and the layouts above it: `/layout`, `/a/layout`, `/a/b/layout`. */
const cssOf = (route) => {
  const segments = route.split('/').slice(1, -1);
  const entries = ['/layout', ...segments.map((_, i) => `/${segments.slice(0, i + 1).join('/')}/layout`), route];
  return [...new Set(entries.flatMap((entry) => pages[entry] ?? []))].filter((f) => f.endsWith('.css'));
};
let css = { route: '', kb: 0 };
for (const route of Object.keys(pages)) {
  if (!route.endsWith('/page')) continue;
  const total = cssOf(route).reduce((sum, f) => sum + kb(f), 0);
  if (total > css.kb) css = { route, kb: total };
  if (total > BUDGET.cssKb) failures.push(`${route}: ${total.toFixed(1)} KB of styles (budget ${BUDGET.cssKb} KB)`);
}

/*
 * The districts in depth (ui/depth, docs/DISTRICTS-3D.md) arrive after the
 * page, on demand, so they are in no page's count above. Held here instead:
 * the engine with its styles, 6.1 KB when written (12 November 2026) and 7.8 KB
 * with the hero picture, the opening of a card and its sound. 8 → 10 KB the
 * same day for the passage into a district (doors, medallion, name), which
 * the owner asked to be an animation worth watching; it is fetched after the
 * page, so no page's arrival pays for it.
 */
const lazy = JSON.parse(readFileSync(path.join(next, 'react-loadable-manifest.json'), 'utf8'));
const depth = Object.entries(lazy).find(([key]) => key.includes('ui/depth/gate'))?.[1]?.files ?? [];
const depthKb = depth.reduce((sum, f) => sum + kb(f), 0);
if (!depth.length) failures.push('the depth engine was not found among the on-demand chunks');
if (depth.some((f) => f.endsWith('.css'))) failures.push('the depth engine loads a stylesheet on demand, which adds a loader to every page (ui/depth/styles.ts)');
if (depthKb > 10) failures.push(`the depth engine: ${depthKb.toFixed(1)} KB (budget 10 KB)`);

/*
 * The city by night (ui/ciudad, docs/LOOK.md) asks for its pieces by itself, so that nobody who sees the site by day pays for
 * them, and no page counts them above. Held here, since 1 January 2027: its styles, which every page of the city has on top of
 * its own (7.1 KB when written), and what comes after the first screen: the movement, the walk and how an answer looks. That last
 * one has had its own styles since the evening of that day, and no longer puts them on a page where nobody has asked anything.
 *
 * 2 January 2027, the owner asked for a city that is "so much more alive": the movement went from 7 to 17 KB. What it has now is the
 * streets of Granada with their names, each lit window, the traffic, the light under a finger and the wave that shows the houses in
 * lines; all of it comes when the page is whole, and never to whoever saves data. The doors of light and the sound are pieces of
 * their own: the first comes when nobody is waiting, and the second only to whoever presses for it.
 * The same day the light that runs over the streets to what the box found took it over those 17, by a fifth of a KB: 18, for what comes
 * when everything else is there. What turns the city to it (turn.ts) is not in it: it comes when somebody touches the box.
 * And its styles went from 8.5 to 9.5: the first click, with which the city is heard (listening.ts), has to be on every page of it.
 *
 * The same day, 18 → 24 KB for the movement and 4 → 4.5 for the sound: he asked that the city follow the real hour, and then for "the
 * day and night circle". That is where the sun and the moon are (sky.ts), what mixes the pictures of the day by three suns, and the sky,
 * the lake and the clouds of each hour. It still comes last, when the page is whole, and the pictures themselves (126 KB on a telephone)
 * are only fetched by day. The bell needs the hour as well (hour.ts). And its styles, 9.5 → 10: what the city says of the hour, and how its
 * names are seen over a lit street. And 4.5 → 5 for the sound: the birds of here by day, where there were only the crickets of the night.
 */
const CITY = { 'styles-css': 10, alive: 24, doors: 6, sound: 5, explore: 6, said: 6 };
const city = Object.entries(CITY).map(([piece, most]) => {
  const files = Object.entries(lazy).find(([key]) => key.includes('ui/ciudad/') && key.endsWith(`./${piece}`))?.[1]?.files ?? [];
  const weighs = files.reduce((sum, f) => sum + kb(f), 0);
  if (!files.length) failures.push(`the city's "${piece}" was not found among the on-demand chunks`);
  if (weighs > most) failures.push(`the city's "${piece}": ${weighs.toFixed(1)} KB (budget ${most} KB)`);
  return `${piece} ${weighs.toFixed(1)}/${most}`;
});

if (failures.length) {
  console.error(`Size budget exceeded:\n  ${failures.join('\n  ')}`);
  process.exit(1);
}
console.log(`Size budget: heaviest page ${heaviest.route} ${heaviest.kb.toFixed(1)}/${BUDGET.pageJsKb} KB JS; styles ${css.route} ${css.kb.toFixed(1)}/${BUDGET.cssKb} KB; depth engine ${depthKb.toFixed(1)}/10 KB; the city: ${city.join(', ')} KB.`);
