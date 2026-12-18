/**
 * Where each district's full page lives. The app's district keys (showcase.ts) and the
 * website's slugs (platform/src/config/districts.ts) were named separately, so the map is
 * written out rather than derived. The driver opens a path natively when the app has the
 * screen (Mercadito); any other path opens the same page on the website.
 */
export const districtPaths: Record<string, string> = {
  mercado: '/mercadito',
  santuario: '/sanctuary',
  movilidad: '/movilidad',
  servicios: '/services',
  trabajo: '/work',
  yavayago: '/yavayago',
  comunidad: '/community',
  animales: '/animals',
  violeta: '/violeta',
  hogar: '/hogar',
  salud: '/salud',
  aprender: '/aprender',
  negocios: '/negocios',
  campo: '/campo',
  barrio: '/barrio',
  diaspora: '/diaspora',
};

export function districtPath(key: string): string | null {
  return districtPaths[key] ?? null;
}
