import type { MessageKey } from '@/i18n';

/**
 * The street of Yavaya: fifteen painted houses, one for each district, in the order in which one walks past them.
 *
 * `sign` is the paint of the letters on the board over the door, and the deep colour of the district wherever the plaza needs
 * one: its buttons, its links. Each reads on the board and under white letters. `wall` is the paint of the house in the sun, and
 * dark letters read on it; `night` is the district's colour on the dark pages (tests/unit/plaza.test.ts checks them all). The pictures are made in tools/calle, and what stands
 * beside each door is written there.
 */
export const HOUSES = [
  { key: 'mercadito', href: '/mercadito', name: 'district.mercadito.name', sign: '#0b5a41', wall: '#3ba976', night: '#6fd3a8' },
  { key: 'services', href: '/services', name: 'district.services.name', sign: '#0a5b6b', wall: '#3facba', night: '#74cfdf' },
  { key: 'work', href: '/work', name: 'district.works.name', sign: '#173a86', wall: '#628bd1', night: '#9cb9ff' },
  { key: 'yavayago', href: '/yavayago', name: 'district.yavayago.name', sign: '#a13f0e', wall: '#f19348', night: '#ffad7d' },
  { key: 'community', href: '/community', name: 'district.community.name', sign: '#5f3a93', wall: '#af89d4', night: '#cfb0ff' },
  { key: 'sanctuary', href: '/sanctuary', name: 'district.sanctuary.name', sign: '#7c5510', wall: '#ede6d9', night: '#e9c46a' },
  { key: 'animals', href: '/animals', name: 'district.animals.name', sign: '#3a6821', wall: '#94b952', night: '#a8d98a' },
  { key: 'hogar', href: '/hogar', name: 'district.hogar.name', sign: '#8d3a1e', wall: '#dd7850', night: '#f5a582' },
  { key: 'movilidad', href: '/movilidad', name: 'district.movilidad.name', sign: '#34566f', wall: '#81a4bc', night: '#a9cbe2' },
  { key: 'salud', href: '/salud', name: 'district.salud.name', sign: '#1f6b52', wall: '#9ed1b9', night: '#8fdcbd' },
  { key: 'aprender', href: '/aprender', name: 'district.aprender.name', sign: '#8f4c0f', wall: '#f1bb4a', night: '#f7c568' },
  { key: 'negocios', href: '/negocios', name: 'district.negocios.name', sign: '#363c43', wall: '#868d91', night: '#c9d0d6' },
  { key: 'campo', href: '/campo', name: 'district.campo.name', sign: '#545a1f', wall: '#b3b058', night: '#d3d67e' },
  { key: 'barrio', href: '/barrio', name: 'district.barrio.name', sign: '#992b2b', wall: '#ef8c77', night: '#ff9d92' },
  { key: 'diaspora', href: '/diaspora', name: 'district.diaspora.name', sign: '#2c3489', wall: '#7d88cb', night: '#b3baff' },
] as const satisfies readonly { key: string; href: string; name: MessageKey; sign: string; wall: string; night: string }[];
export type HouseKey = (typeof HOUSES)[number]['key'];
/** By its key, or by the older name that a page may still give it ("works", in the registry of districts). */
export const houseOf = (key: string | undefined): (typeof HOUSES)[number] | undefined => HOUSES.find((house) => house.key === (key === 'works' ? 'work' : key));

/** The colour of the board as the sun leaves it, taken from the pictures: what the letters are read against. */
export const BOARD_COLOUR = '#e6ddcd';

/** What anybody can do here on an ordinary day, each with the thing that says it (tools/calle/things.py). The menus list them all. */
export const EVERYDAY = [
  { key: 'estafa', href: '/roxi/escudo' },
  { key: 'precios', href: '/a-cuanto-esta' },
  { key: 'bus', href: '/bus' },
  { key: 'papeles', href: '/fotos-a-pdf' },
  { key: 'cartas', href: '/roxi/cartas' },
  { key: 'ayudas', href: '/roxi/ayudas' },
  { key: 'hoy', href: '/hoy' },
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
/** How many of them the home page shows: whole rows of three on a telephone and of six on a computer. */
export const ON_HOME = 18;
export type EverydayKey = (typeof EVERYDAY)[number]['key'];

/** Which wall opens each of Yavaya's own pages (the names of ui/site/art.tsx, PAGE_PHOTOS): they have no house of their own, so they borrow one. */
export const PAGE_WALL: Record<string, HouseKey> = {
  districts: 'barrio', trust: 'services', reputation: 'aprender', tokens: 'negocios', roadmap: 'movilidad', street: 'community', transparency: 'diaspora', status: 'work',
  sanctuary: 'sanctuary', 'sanctuary-church': 'sanctuary', 'sanctuary-word': 'sanctuary',
};
