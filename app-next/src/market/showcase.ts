import { S } from '../strings.ts';

type Title = (typeof S.districtNames)[number];
type Entry = { key: string; icon: () => number; arrival: () => number; movie: () => number; aspect: number };

// Literal requires are necessary for Metro. Photos, voice and media are bundled offline.
// Keep the assets together by title even if the order in the district picker changes.
const catalog = {
  'Mercadito': {
    key: 'mercado', aspect: 1,
    icon: () => require('../../assets/districts/nexus/mercado.png'),
    arrival: () => require('../../assets/districts/nexus/arrivals/mercado.png'),
    movie: () => require('../../assets/districts/mercadito-v2.mp4'),
  },
  'Santuario': {
    key: 'santuario', aspect: 9 / 16,
    icon: () => require('../../assets/districts/nexus/santuario.png'),
    arrival: () => require('../../assets/districts/nexus/arrivals/santuario.png'),
    movie: () => require('../../assets/districts/films/santuario.mp4'),
  },
  'Movilidad': {
    key: 'movilidad', aspect: 1,
    icon: () => require('../../assets/districts/nexus/movilidad.png'),
    arrival: () => require('../../assets/districts/nexus/arrivals/movilidad.png'),
    movie: () => require('../../assets/districts/films/movilidad.mp4'),
  },
  'Servicios': {
    key: 'servicios', aspect: 1,
    icon: () => require('../../assets/districts/nexus/servicios.png'),
    arrival: () => require('../../assets/districts/nexus/arrivals/servicios.png'),
    movie: () => require('../../assets/districts/films/servicios.mp4'),
  },
  'Trabajo': {
    key: 'trabajo', aspect: 1,
    icon: () => require('../../assets/districts/nexus/trabajo.png'),
    arrival: () => require('../../assets/districts/nexus/arrivals/trabajo.png'),
    movie: () => require('../../assets/districts/films/trabajo.mp4'),
  },
  'YavayaGo': {
    key: 'yavayago', aspect: 1,
    icon: () => require('../../assets/districts/nexus/yavayago.png'),
    arrival: () => require('../../assets/districts/nexus/arrivals/yavayago.png'),
    movie: () => require('../../assets/districts/films/yavayago.mp4'),
  },
  'Comunidad': {
    key: 'comunidad', aspect: 1,
    icon: () => require('../../assets/districts/nexus/comunidad.png'),
    arrival: () => require('../../assets/districts/nexus/arrivals/comunidad.png'),
    movie: () => require('../../assets/districts/films/comunidad.mp4'),
  },
  'Animales': {
    key: 'animales', aspect: 1,
    icon: () => require('../../assets/districts/nexus/animales.png'),
    arrival: () => require('../../assets/districts/nexus/arrivals/animales.png'),
    movie: () => require('../../assets/districts/films/animales.mp4'),
  },
  'Espacio Violeta': {
    key: 'violeta', aspect: 1,
    icon: () => require('../../assets/districts/nexus/violeta.png'),
    arrival: () => require('../../assets/districts/nexus/arrivals/violeta.png'),
    movie: () => require('../../assets/districts/films/violeta.mp4'),
  },
  'Hogar': {
    key: 'hogar', aspect: 1,
    icon: () => require('../../assets/districts/nexus/hogar.png'),
    arrival: () => require('../../assets/districts/nexus/arrivals/hogar.png'),
    movie: () => require('../../assets/districts/films/hogar.mp4'),
  },
  'Salud y Bienestar': {
    key: 'salud', aspect: 1,
    icon: () => require('../../assets/districts/nexus/salud.png'),
    arrival: () => require('../../assets/districts/nexus/arrivals/salud.png'),
    movie: () => require('../../assets/districts/films/salud.mp4'),
  },
  'Aprender': {
    key: 'aprender', aspect: 1,
    icon: () => require('../../assets/districts/nexus/aprender.png'),
    arrival: () => require('../../assets/districts/nexus/arrivals/aprender.png'),
    movie: () => require('../../assets/districts/films/aprender.mp4'),
  },
  'Negocios': {
    key: 'negocios', aspect: 1,
    icon: () => require('../../assets/districts/nexus/negocios.png'),
    arrival: () => require('../../assets/districts/nexus/arrivals/negocios.png'),
    movie: () => require('../../assets/districts/films/negocios.mp4'),
  },
  'Campo': {
    key: 'campo', aspect: 1,
    icon: () => require('../../assets/districts/nexus/campo.png'),
    arrival: () => require('../../assets/districts/nexus/arrivals/campo.png'),
    movie: () => require('../../assets/districts/films/campo.mp4'),
  },
  'Barrio': {
    key: 'barrio', aspect: 1,
    icon: () => require('../../assets/districts/nexus/barrio.png'),
    arrival: () => require('../../assets/districts/nexus/arrivals/barrio.png'),
    movie: () => require('../../assets/districts/films/barrio.mp4'),
  },
  'Diáspora': {
    key: 'diaspora', aspect: 1,
    icon: () => require('../../assets/districts/nexus/diaspora.png'),
    arrival: () => require('../../assets/districts/nexus/arrivals/diaspora.png'),
    movie: () => require('../../assets/districts/films/diaspora.mp4'),
  },
} satisfies Record<Title, Entry>;

export const showcases = S.districtNames.map(title => ({title, ...catalog[title]}));
export const santuarioId = showcases.findIndex(item => item.key === 'santuario');
export const marketId = S.districtNames.indexOf(S.market);
export type Focus = { id: number | null; phase: 'hand' | 'zoom' | 'film' };
type Event = { type: 'pick' | 'arrived' | 'resume' | 'cinema'; id: number } | { type: 'cancel' | 'lower' };

export function focusDistrict(state: Focus, event: Event): Focus {
  switch (event.type) {
    case 'lower': return {id: null, phase: 'hand'};
    case 'cancel': return {id: state.id, phase: 'hand'};
    case 'resume':
      return state.phase === 'hand' && showcases[event.id] ? {id: event.id, phase: 'hand'} : state;
    case 'cinema':
      // The studio has no animation between choosing a film and viewing it.
      return showcases[event.id] && (state.id===null || state.id===event.id)
        ? {id:event.id,phase:'film'} : state;
    case 'pick':
      if (!showcases[event.id] || state.phase === 'film') return state;
      return {id: event.id, phase: state.id === event.id ? 'zoom' : 'hand'};
    case 'arrived':
      // Ignore completions sent by an old native animation after a change of mind.
      return state.phase === 'zoom' && state.id === event.id ? {...state, phase: 'film'} : state;
  }
}
