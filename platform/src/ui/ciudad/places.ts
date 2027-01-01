import type { MessageKey } from '@/i18n';
import type { HouseKey } from '@/ui/plaza/houses';
import type { IconName } from '@/ui/site/icons';

/**
 * Where each place of Yavaya stands in the picture of the city (public/ciudad/granada-*), as fractions of the whole picture from
 * its upper left. The workshop says them (tools/ciudad/view.py) and only the names are put by hand: the picture, the names over it,
 * the beams, the pools of light and what moves all read from here, so that they cannot drift apart.
 *
 * `foot`: where its beam touches the ground. `label`: where its name stands over the roofs. `far`: how far it is from whoever
 * looks, in metres, for what is nearer to pass in front. `light`: the box of its own pool of light (left, top, width, height).
 */
export type Place = { foot: readonly [number, number]; label: readonly [number, number]; far: number; light: readonly [number, number, number, number] };
export const PLACES: Readonly<Record<HouseKey, Place>> = {
  mercadito: { foot: [0.7548, 0.5616], label: [0.735, 0.455], far: 820, light: [0.6675, 0.4707, 0.1833, 0.1225] },
  services: { foot: [0.5225, 0.6014], label: [0.562, 0.535], far: 727, light: [0.4747, 0.5446, 0.0956, 0.0758] },
  work: { foot: [0.3971, 0.8204], label: [0.41, 0.785], far: 448, light: [0.3332, 0.7359, 0.1259, 0.1247] },
  yavayago: { foot: [0.7029, 0.6791], label: [0.723, 0.619], far: 596, light: [0.6543, 0.6182, 0.1004, 0.0845] },
  community: { foot: [0.5671, 0.746], label: [0.6, 0.645], far: 515, light: [0.522, 0.6754, 0.0906, 0.0959] },
  sanctuary: { foot: [0.5074, 0.7196], label: [0.462, 0.545], far: 544, light: [0.3066, 0.5302, 0.236, 0.2397] },
  animals: { foot: [0.4379, 0.5702], label: [0.395, 0.49], far: 798, light: [0.3857, 0.5124, 0.1033, 0.0764] },
  hogar: { foot: [0.7092, 0.8089], label: [0.713, 0.735], far: 457, light: [0.6353, 0.7121, 0.1541, 0.1446] },
  movilidad: { foot: [0.648, 0.6546], label: [0.655, 0.565], far: 632, light: [0.5983, 0.5964, 0.102, 0.0812] },
  salud: { foot: [0.8456, 0.6088], label: [0.85, 0.54], far: 712, light: [0.7926, 0.55, 0.1101, 0.0794] },
  aprender: { foot: [0.8634, 0.8412], label: [0.869, 0.77], far: 432, light: [0.7816, 0.7393, 0.172, 0.1555] },
  negocios: { foot: [0.8441, 0.6802], label: [0.869, 0.655], far: 594, light: [0.7928, 0.6206, 0.1066, 0.0835] },
  campo: { foot: [0.4434, 0.4554], label: [0.445, 0.395], far: 1243, light: [0.3984, 0.4126, 0.0893, 0.0531] },
  barrio: { foot: [0.5436, 0.494], label: [0.546, 0.43], far: 1047, light: [0.5005, 0.4493, 0.0862, 0.0566] },
  diaspora: { foot: [0.121, 0.5975], label: [0.14, 0.568], far: 735, light: [0.0785, 0.5446, 0.0811, 0.0673] },
};

/** The whole picture, and the part of its width that a telephone is shown, with its full height: the half where the four real places are. */
export const PICTURE = { ratio: 3840 / 2726, phone: [0.33, 0.83] } as const;

/** From where it is seen, in metres over the lake, and how a row of it becomes a distance on flat ground: height / (row × slope − rise). */
export const CAMERA = { height: 190, slope: 0.7418, rise: 0.1852 } as const;

/**
 * The four that have their name on the first screen of a telephone: the ones that stand where they stand in the real Granada
 * (tools/ciudad/view.py). Santuario is the cathedral, Comunidad the central park, Trabajo the offices on the corner of the Plaza de
 * la Independencia, and Mercadito, in gold, the municipal market four blocks to the south.
 */
export const FIRST: readonly HouseKey[] = ['work', 'sanctuary', 'community', 'mercadito'];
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
export const MINIATURE: Readonly<Record<HouseKey, number>> = { mercadito: 430, services: 451, work: 551, yavayago: 413, community: 401, sanctuary: 548, animals: 401, hogar: 438, movilidad: 379, salud: 421, aprender: 416, negocios: 415, campo: 421, barrio: 390, diaspora: 570 };
export const MINIATURE_WIDTH = 720;

/** Lit windows of the picture that may grow warmer: where, in thousandths of it, and how far, in metres (tools/ciudad). */
export const WINDOWS: ReadonlyArray<readonly [number, number, number]> = [[509, 596, 727], [717, 559, 808], [864, 823, 441], [695, 674, 596], [732, 813, 451], [391, 818, 434], [472, 963, 357], [433, 564, 802], [107, 594, 731], [390, 711, 542], [312, 925, 377], [32, 913, 384], [778, 527, 806], [179, 897, 393], [246, 911, 385], [471, 684, 523], [545, 681, 590], [141, 751, 497], [623, 831, 437], [395, 941, 367], [219, 752, 507], [953, 799, 462], [298, 756, 493], [932, 706, 547], [545, 968, 348], [618, 680, 580]].map(([x, y, far]) => [x! / 1000, y! / 1000, far!] as const);
