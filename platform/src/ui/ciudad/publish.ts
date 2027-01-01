import type { MessageKey } from '@/i18n';
import type { HouseKey } from '@/ui/plaza/houses';

/**
 * Everything somebody can publish, in the order in which it is asked for, and where each thing is done (app/publicar). Each
 * page asks for an account by itself when it needs one and brings them back to it: nothing of that is decided here.
 */
export const PUBLISH: ReadonlyArray<{ key: string; label: MessageKey; href: string; house: HouseKey }> = [
  { key: 'mercadito', label: 'ciudad.publish.mercadito', href: '/mercadito/publish', house: 'mercadito' },
  { key: 'services', label: 'ciudad.publish.services', href: '/services/new', house: 'services' },
  { key: 'work', label: 'ciudad.publish.work', href: '/work/posts/new', house: 'work' },
  { key: 'offer', label: 'ciudad.publish.offer', href: '/services/provider', house: 'services' },
  { key: 'hogar', label: 'ciudad.publish.hogar', href: '/hogar/new', house: 'hogar' },
  { key: 'wanted', label: 'ciudad.publish.wanted', href: '/lo-busco', house: 'mercadito' },
  { key: 'community', label: 'ciudad.publish.community', href: '/community/new', house: 'community' },
  { key: 'animals', label: 'ciudad.publish.animals', href: '/animals/lost', house: 'animals' },
  { key: 'movilidad', label: 'ciudad.publish.movilidad', href: '/movilidad/new', house: 'movilidad' },
  { key: 'barrio', label: 'ciudad.publish.barrio', href: '/barrio/new', house: 'barrio' },
  { key: 'aprender', label: 'ciudad.publish.aprender', href: '/aprender/new', house: 'aprender' },
  { key: 'campo', label: 'ciudad.publish.campo', href: '/campo/new', house: 'campo' },
  { key: 'negocios', label: 'ciudad.publish.negocios', href: '/negocios/new', house: 'negocios' },
  { key: 'salud', label: 'ciudad.publish.salud', href: '/salud/new', house: 'salud' },
  { key: 'diaspora', label: 'ciudad.publish.diaspora', href: '/diaspora/new', house: 'diaspora' },
];
