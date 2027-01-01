/**
 * Tells the search engines that take a notice which pages changed, so that they read them again at once (IndexNow: Bing and
 * whoever uses its list, Yandex, Seznam, Naver). `node scripts/tell-search.mjs`, once the new words of the pages are live
 * and PAGES_CHANGED says so (src/server/seo.ts, docs/VOICE.md).
 *
 * Google takes no notice from anybody: it reads the dates of the sitemap when it comes, and the owner can ask for one page
 * in Search Console ("Request indexing").
 *
 * The key is no secret: it only proves that whoever sends the list can also put a file on the site (public/<key>.txt).
 */
const SITE = (process.env.SITE ?? 'https://yavaya.lat').replace(/\/$/, '');
const KEY = '59102d95b97ec5f8646f2d9fa2855eed';

const read = async (path) => { const answer = await fetch(SITE + path); if (!answer.ok) throw new Error(`${path}: ${answer.status}`); return answer.text(); };
if ((await read(`/${KEY}.txt`)).trim() !== KEY) throw new Error('The key is not on the site');
// <loc>https://yavaya.lat/mercadito</loc>, <xhtml:link rel="alternate" hreflang="en" href="https://yavaya.lat/mercadito?lang=en" />. Tester: https://regex101.com/?flavor=javascript
const pages = [...new Set([...(await read('/sitemap.xml')).matchAll(/<loc>([^<]+)<\/loc>|hreflang="en" href="([^"]+)"/g)].map((found) => (found[1] ?? found[2]).replaceAll('&amp;', '&')))];
const answer = await fetch('https://api.indexnow.org/indexnow', {
  method: 'POST',
  headers: { 'content-type': 'application/json; charset=utf-8' },
  body: JSON.stringify({ host: new URL(SITE).host, key: KEY, keyLocation: `${SITE}/${KEY}.txt`, urlList: pages }),
});
console.log(`${pages.length} pages: ${answer.status} ${answer.statusText}`, await answer.text());
if (answer.status !== 200 && answer.status !== 202) process.exit(1);
