import type { MetadataRoute } from 'next';
import { db } from '@/server/db/client';
import { lookEnabled } from '@/server/domains/platform/looks';

// Read per request: the icons follow the owner's "logo" switch.
export const dynamic = 'force-dynamic';

/** Lets Yavaya be added to a phone's home screen with its own name and icon. */
export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const p = (await lookEnabled(db(), 'logo')) ? '/logo-' : '/';
  return {
    name: 'Yavaya — El hogar digital de Centroamérica',
    short_name: 'Yavaya',
    description: 'Compra, vende, trabaja, pide ayuda y pertenece — con una sola cuenta y una sola reputación.',
    id: '/',
    start_url: '/',
    display: 'standalone',
    background_color: '#071b22',
    theme_color: '#071b22',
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
