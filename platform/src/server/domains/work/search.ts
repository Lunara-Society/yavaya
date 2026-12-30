import { WORK_FIELDS, EMPLOYMENT_TYPES } from '@/config/work';
import { understand } from '@/server/search/understand';

export type WorkQuery = Partial<Record<'q' | 'field' | 'kind' | 'employment' | 'place' | 'remote' | 'page', string | string[]>>;

/** The public board and mobile feed interpret the same links. Never silently drop a filter on page two. */
export function workSearch(query: WorkQuery) {
  const one = (s: string | string[] | undefined) => typeof s === 'string' ? s.trim() : '';
  const include = (values: readonly string[], s: string) => values.includes(s) ? s : undefined;
  const q = one(query.q).replace(/\s+/g, ' ').slice(0, 80);
  const field = include(WORK_FIELDS, one(query.field));
  const employment = include(EMPLOYMENT_TYPES, one(query.employment));
  const kind = employment ? undefined : include(['job', 'project'], one(query.employment) || one(query.kind));
  const remoteOnly = one(query.remote) === '1';
  const page = Math.min(200, Math.max(1, parseInt(one(query.page), 10) || 1));
  const place = one(query.place) || undefined;
  const filters = { field, kind, employment, remoteOnly, page, look: q ? understand(q) : undefined };
  function href(to: number, area?: string) {
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (field) params.set('field', field);
    if (kind) params.set('kind', kind);
    if (employment) params.set('employment', employment);
    if (area) params.set('place', area);
    if (remoteOnly) params.set('remote','1');
    if (to > 1) params.set('page', String(to));
    return params.size ? '/work?' + params.toString() : '/work';
  }
  return { q, place, filters, href };
}
