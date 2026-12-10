import type { CivilizationId } from '../civilizations/registry';

/**
 * Each world's own short sound, played once as it comes to the front of the
 * home (AX-D073): a market murmur for Mercadito, birds for Campo, bells for
 * Santuario. Made by mobile/tools/audio/make-world-sounds.py, which keeps the
 * prompts they were generated from.
 */
export const WORLD_SOUNDS: Record<CivilizationId, number> = {
  mercadito: require('../../assets/audio/worlds/mercadito.m4a'),
  services: require('../../assets/audio/worlds/services.m4a'),
  community: require('../../assets/audio/worlds/community.m4a'),
  sanctuary: require('../../assets/audio/worlds/sanctuary.m4a'),
  animals: require('../../assets/audio/worlds/animals.m4a'),
  work: require('../../assets/audio/worlds/work.m4a'),
  violeta: require('../../assets/audio/worlds/violeta.m4a'),
  hogar: require('../../assets/audio/worlds/hogar.m4a'),
  movilidad: require('../../assets/audio/worlds/movilidad.m4a'),
  salud: require('../../assets/audio/worlds/salud.m4a'),
  aprender: require('../../assets/audio/worlds/aprender.m4a'),
  negocios: require('../../assets/audio/worlds/negocios.m4a'),
  campo: require('../../assets/audio/worlds/campo.m4a'),
  barrio: require('../../assets/audio/worlds/barrio.m4a'),
  diaspora: require('../../assets/audio/worlds/diaspora.m4a'),
  // A retro motorcycle rolling past (AX-D077).
  yavayago: require('../../assets/audio/worlds/yavayago.m4a'),
};
