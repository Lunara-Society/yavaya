import { easyWords } from '@/i18n/easy';
import { getTranslator } from '@/i18n/server';

export const dynamic = 'force-dynamic';

/** The icon of the simple screen: it opens straight on it, and not on Yavaya's front page (docs/roxi/EASY.md). */
export async function GET(): Promise<Response> {
  const { locale } = await getTranslator();
  const { title, description } = easyWords(locale);
  return new Response(JSON.stringify({
    name: `${title} · Yavaya`, short_name: title, description, id: '/roxi/facil', start_url: '/roxi/facil', scope: '/', display: 'standalone', background_color: '#0b2027', theme_color: '#0b2027', lang: locale,
    icons: [{ src: '/roxi/icon-192.png', sizes: '192x192', type: 'image/png' }],
  }), { headers: { 'content-type': 'application/manifest+json; charset=utf-8', 'cache-control': 'no-store' } });
}
