import type { MetadataRoute } from 'next';
import { db } from '@/server/db/client';
import { lookEnabled } from '@/server/domains/platform/looks';

// Read per request: the icons follow the owner's "logo" switch, and the colours the looks that are on.
export const dynamic = 'force-dynamic';

/** Lets Yavaya be added to a phone's home screen with its own name and icon. */
export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const [logo, plaza, city] = await Promise.all([lookEnabled(db(), 'logo'), lookEnabled(db(), 'plaza'), lookEnabled(db(), 'ciudad')]);
  const p = logo ? '/logo-' : '/';
  const colour = !plaza ? '#071b22' : city ? '#020606' : '#ffffff';
  return {
    name: 'Yavaya — La plaza de Centroamérica',
    short_name: 'Yavaya',
    description: 'Aquí la gente compra, vende, busca trabajo y se ayuda entre vecinos.',
    id: '/',
    start_url: '/',
    display: 'standalone',
    background_color: colour,
    theme_color: colour,
    lang: 'es',
    // On an Android telephone: held down, the icon opens these; and whatever is shared from another app can be given to Roxi, who reads it (docs/roxi/SCAMS.md).
    shortcuts: [
      { name: 'Habla con Roxi', short_name: 'Roxi', url: '/roxi/chat', icons: [{ src: '/roxi/icon-192.png', sizes: '192x192', type: 'image/png' }] },
      { name: 'Mi lista', url: '/roxi/lista', icons: [{ src: `${p}icon-192.png`, sizes: '192x192', type: 'image/png' }] },
      { name: 'Vender algo', url: '/roxi/chat#di=Quiero%20vender%20algo', icons: [{ src: `${p}icon-192.png`, sizes: '192x192', type: 'image/png' }] },
      { name: 'Mi libreta', url: '/roxi/negocio', icons: [{ src: `${p}icon-192.png`, sizes: '192x192', type: 'image/png' }] },
    ],
    share_target: { action: '/roxi/compartir', method: 'POST', enctype: 'multipart/form-data', params: { title: 'title', text: 'text', url: 'url' } },
    icons: [
      { src: `${p}icon-192.png`, sizes: '192x192', type: 'image/png' },
      { src: `${p}icon-512.png`, sizes: '512x512', type: 'image/png' },
      { src: `${p}icon-maskable-512.png`, sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
