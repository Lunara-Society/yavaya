import type { MessageKey } from '@/i18n';
import type { HouseKey } from '@/ui/plaza/houses';
import type { IconName } from '@/ui/site/icons';

/**
 * Where each place of Yavaya stands in the picture of the city (public/ciudad/granada-*), as fractions of the whole picture from
 * its upper left. The workshop writes them when it draws (tools/ciudad/city.py): the picture, the names over it, the beams, the
 * pools of light and what moves all read from here, so that they cannot drift apart.
 *
 * `foot`: where its beam touches the ground. `label`: where its name stands over the roofs. `far`: how far it is from whoever
 * looks, in metres, for what is nearer to pass in front. `light`: the box of its own pool of light (left, top, width, height).
 */
export type Place = { foot: readonly [number, number]; label: readonly [number, number]; far: number; light: readonly [number, number, number, number] };
export const PLACES: Readonly<Record<HouseKey, Place>> = {
  mercadito: { foot: [0.3303, 0.8251], label: [0.3166, 0.663], far: 210, light: [0.1992, 0.6732, 0.2395, 0.2844] },
  services: { foot: [0.6339, 0.5336], label: [0.6392, 0.4426], far: 417, light: [0.5846, 0.4714, 0.1043, 0.0898] },
  work: { foot: [0.4108, 0.5239], label: [0.4065, 0.4108], far: 431, light: [0.3581, 0.4623, 0.102, 0.0882] },
  yavayago: { foot: [0.8305, 0.6817], label: [0.847, 0.5743], far: 278, light: [0.7637, 0.594, 0.1514, 0.1402] },
  community: { foot: [0.6301, 0.7363], label: [0.6381, 0.6091], far: 247, light: [0.5746, 0.6405, 0.1192, 0.1488] },
  sanctuary: { foot: [0.8698, 0.7759], label: [0.8971, 0.6239], far: 229, light: [0.7787, 0.6528, 0.2144, 0.2125] },
  animals: { foot: [0.5784, 0.4691], label: [0.5812, 0.3864], far: 533, light: [0.5337, 0.4165, 0.0929, 0.0723] },
  hogar: { foot: [0.155, 0.6018], label: [0.1384, 0.495], far: 339, light: [0.0735, 0.525, 0.1471, 0.1182] },
  movilidad: { foot: [0.7773, 0.6062], label: [0.7887, 0.5147], far: 335, light: [0.7176, 0.5349, 0.1309, 0.1108] },
  salud: { foot: [0.9045, 0.562], label: [0.9235, 0.4561], far: 380, light: [0.8364, 0.4871, 0.1566, 0.1121] },
  aprender: { foot: [0.2835, 0.619], label: [0.2736, 0.5177], far: 324, light: [0.2084, 0.5393, 0.1385, 0.1252] },
  negocios: { foot: [0.9149, 0.6238], label: [0.9321, 0.5325], far: 319, light: [0.8525, 0.5522, 0.1421, 0.1112] },
  campo: { foot: [0.6221, 0.37], label: [0.6258, 0.2947], far: 930, light: [0.5788, 0.328, 0.0908, 0.0529] },
  barrio: { foot: [0.8053, 0.4511], label: [0.8164, 0.365], far: 577, light: [0.7526, 0.3974, 0.1162, 0.0733] },
  diaspora: { foot: [0.3252, 0.4589], label: [0.3194, 0.356], far: 557, light: [0.2925, 0.4175, 0.0619, 0.0531] },
};

/** The whole picture, and the part of its width that a telephone is shown: the middle, with its full height. */
export const PICTURE = { ratio: 3840 / 2726, phone: [0.25, 0.75] } as const;

/** The three that have their name on the first screen of a telephone, as people ask for them most. Mercadito is the one in gold. */
export const FIRST: readonly HouseKey[] = ['work', 'services', 'mercadito'];
export const IN_GOLD: HouseKey = 'mercadito';

/** The sign of each place, from the icons that the site already has. */
export const SIGN: Readonly<Record<HouseKey, IconName>> = { mercadito: 'mercadito', services: 'services', work: 'work', yavayago: 'yavayago', community: 'community', sanctuary: 'sanctuary', animals: 'animals', hogar: 'house', movilidad: 'car', salud: 'medical', aprender: 'school', negocios: 'store', campo: 'sprout', barrio: 'megaphone', diaspora: 'heart' };

/** What can be done in each place without going to look for it there: pages that exist (tests/unit/ciudad.test.ts opens each one), by the names that they have everywhere else. */
export const SHORTCUTS: Readonly<Record<HouseKey, ReadonlyArray<readonly [label: MessageKey, href: string]>>> = {
  mercadito: [['ciudad.publish.mercadito', '/mercadito/publish'], ['ciudad.publish.wanted', '/lo-busco'], ['plaza.everyday.precios', '/a-cuanto-esta']],
  services: [['ciudad.publish.services', '/services/new'], ['ciudad.publish.offer', '/services/provider'], ['plaza.everyday.turno', '/turno']],
  work: [['ciudad.publish.work', '/work/posts/new'], ['plaza.everyday.hoy', '/hoy']],
  yavayago: [['board.door.trips', '/yavayago/viajes'], ['plaza.everyday.hoy', '/hoy']],
  community: [['ciudad.publish.community', '/community/new'], ['plaza.everyday.juntos', '/juntos']],
  sanctuary: [],
  animals: [['ciudad.publish.animals', '/animals/lost']],
  hogar: [['ciudad.publish.hogar', '/hogar/new'], ['plaza.everyday.cortes', '/cortes']],
  movilidad: [['plaza.everyday.bus', '/bus'], ['ciudad.publish.movilidad', '/movilidad/new'], ['plaza.everyday.llego', '/llego']],
  salud: [['ciudad.publish.salud', '/salud/new']],
  aprender: [['plaza.everyday.repaso', '/repaso'], ['ciudad.publish.aprender', '/aprender/new']],
  negocios: [['plaza.everyday.imagen', '/imagen'], ['ciudad.publish.negocios', '/negocios/new']],
  campo: [['ciudad.publish.campo', '/campo/new'], ['plaza.everyday.alcanza', '/alcanza']],
  barrio: [['ciudad.publish.barrio', '/barrio/new'], ['plaza.everyday.hoy', '/hoy']],
  diaspora: [['ciudad.publish.diaspora', '/diaspora/new'], ['plaza.everyday.volvi', '/roxi/volvi']],
};

/** The size of each miniature, as derive.py cuts it, so that nothing jumps when it arrives. */
export const MINIATURE: Readonly<Record<HouseKey, number>> = { mercadito: 386, services: 451, work: 551, yavayago: 413, community: 401, sanctuary: 465, animals: 401, hogar: 438, movilidad: 379, salud: 421, aprender: 416, negocios: 415, campo: 421, barrio: 390, diaspora: 570 };
export const MINIATURE_WIDTH = 720;

/** Lit windows of the picture that may grow warmer: where, in thousandths of it, and how far, in metres (tools/ciudad). */
export const WINDOWS: ReadonlyArray<readonly [number, number, number]> = [[975, 913, 181], [1, 685, 274], [673, 968, 168], [824, 448, 572], [311, 457, 553], [685, 641, 303], [317, 671, 282], [454, 775, 228], [829, 810, 208], [628, 512, 421], [171, 714, 257], [389, 726, 251], [570, 462, 541], [68, 780, 226], [200, 590, 348], [776, 552, 379], [746, 773, 229], [121, 629, 312], [767, 669, 284], [636, 624, 317], [907, 871, 193], [235, 672, 281]].map(([x, y, far]) => [x! / 1000, y! / 1000, far!] as const);
