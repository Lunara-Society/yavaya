/**
 * Where a member publishes in each district (the website's own pages). Used by
 * the district screen's button and by the home's preview when a district has
 * no posts yet. Districts without a publish page are absent.
 */
export const PUBLISH: Readonly<Record<string, { label: string; path: string }>> = {
  mercadito: { label: 'Publicar un anuncio', path: '/mercadito/publish' },
  work: { label: 'Publicar un trabajo', path: '/work/posts/new' },
  community: { label: 'Pedir u ofrecer ayuda', path: '/community/new' },
  services: { label: 'Pedir un servicio', path: '/services/new' },
  animals: { label: 'Reportar perdido o encontrado', path: '/animals/lost' },
};
