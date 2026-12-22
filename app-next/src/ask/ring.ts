import type { IconName } from '../hub/icons';

/** The compass's sixteen places, clockwise from the top: selling and work first, then home and neighbours, care, land and roads. */
export const RING: ReadonlyArray<{ district: string; icon: IconName }> = [
  { district: 'mercado', icon: 'stall' },
  { district: 'negocios', icon: 'tag' },
  { district: 'servicios', icon: 'wrench' },
  { district: 'trabajo', icon: 'pen' },
  { district: 'hogar', icon: 'house' },
  { district: 'barrio', icon: 'bolt' },
  { district: 'comunidad', icon: 'town' },
  { district: 'aprender', icon: 'cards' },
  { district: 'salud', icon: 'heart' },
  { district: 'violeta', icon: 'shield' },
  { district: 'santuario', icon: 'candle' },
  { district: 'animales', icon: 'paw' },
  { district: 'campo', icon: 'sprout' },
  { district: 'movilidad', icon: 'route' },
  { district: 'yavayago', icon: 'parcel' },
  { district: 'diaspora', icon: 'bridge' },
];
