import type { MessageKey } from '@/i18n';

/**
 * The street of Yavaya: fifteen painted houses, one for each district, in the order in which one walks past them.
 *
 * `sign` is the paint of the letters on the board over the door, and the deep colour of the district wherever the plaza needs
 * one: its tiles, its buttons. Each reads on the board and under white letters (tests/unit/plaza.test.ts). The pictures are
 * made in tools/calle, and what stands beside each door is written there.
 */
export const HOUSES = [
  { key: 'mercadito', href: '/mercadito', name: 'district.mercadito.name', sign: '#0b5a41' },
  { key: 'services', href: '/services', name: 'district.services.name', sign: '#0a5b6b' },
  { key: 'work', href: '/work', name: 'district.works.name', sign: '#173a86' },
  { key: 'yavayago', href: '/yavayago', name: 'district.yavayago.name', sign: '#a13f0e' },
  { key: 'community', href: '/community', name: 'district.community.name', sign: '#5f3a93' },
  { key: 'sanctuary', href: '/sanctuary', name: 'district.sanctuary.name', sign: '#7c5510' },
  { key: 'animals', href: '/animals', name: 'district.animals.name', sign: '#3a6821' },
  { key: 'hogar', href: '/hogar', name: 'district.hogar.name', sign: '#8d3a1e' },
  { key: 'movilidad', href: '/movilidad', name: 'district.movilidad.name', sign: '#34566f' },
  { key: 'salud', href: '/salud', name: 'district.salud.name', sign: '#1f6b52' },
  { key: 'aprender', href: '/aprender', name: 'district.aprender.name', sign: '#8f4c0f' },
  { key: 'negocios', href: '/negocios', name: 'district.negocios.name', sign: '#363c43' },
  { key: 'campo', href: '/campo', name: 'district.campo.name', sign: '#545a1f' },
  { key: 'barrio', href: '/barrio', name: 'district.barrio.name', sign: '#a83232' },
  { key: 'diaspora', href: '/diaspora', name: 'district.diaspora.name', sign: '#2c3489' },
] as const satisfies readonly { key: string; href: string; name: MessageKey; sign: string }[];
export type HouseKey = (typeof HOUSES)[number]['key'];
export const houseOf = (key: string): (typeof HOUSES)[number] | undefined => HOUSES.find((house) => house.key === key);

/** The colour of the board as the sun leaves it, taken from the pictures: what the letters are read against. */
export const BOARD_COLOUR = '#e6ddcd';

/** What anybody can do here on an ordinary day, each with the thing that says it (tools/calle/things.py). */
export const EVERYDAY = [
  { key: 'estafa', href: '/roxi/escudo' },
  { key: 'precios', href: '/a-cuanto-esta' },
  { key: 'bus', href: '/bus' },
  { key: 'papeles', href: '/fotos-a-pdf' },
  { key: 'cartas', href: '/roxi/cartas' },
  { key: 'ayudas', href: '/roxi/ayudas' },
  { key: 'turno', href: '/turno' },
  { key: 'juntos', href: '/juntos' },
  { key: 'lista', href: '/roxi/lista' },
  { key: 'alcanza', href: '/alcanza' },
  { key: 'repaso', href: '/repaso' },
  { key: 'cortes', href: '/cortes' },
  { key: 'felicita', href: '/felicita' },
  { key: 'imagen', href: '/imagen' },
  { key: 'volvi', href: '/roxi/volvi' },
  { key: 'llego', href: '/llego' },
  { key: 'facil', href: '/roxi/facil' },
  { key: 'guias', href: '/roxi/guias' },
] as const satisfies readonly { key: string; href: string }[];
export type EverydayKey = (typeof EVERYDAY)[number]['key'];

/** Which wall opens each of Yavaya's own pages: they have no house of their own, so they borrow the one that suits them. */
export const PAGE_WALL: Record<string, HouseKey> = { districts: 'barrio', trust: 'services', reputation: 'aprender', tokens: 'negocios', about: 'community', roadmap: 'movilidad', sanctuary: 'sanctuary', status: 'work' };
