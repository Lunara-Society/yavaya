export type Filters = { q: string; employment: string; remote: boolean; field?: string; place?: string };
export const clear: Filters = { q: '', employment: '', remote: false };

export function boardQuery(filters: Filters, page: number) {
  const params = new URLSearchParams();
  const q = filters.q.trim().replace(/\s+/g, ' ').slice(0, 80);
  if (q) params.set('q', q);
  if (filters.employment) params.set('employment', filters.employment);
  if (filters.remote) params.set('remote', '1');
  if (filters.field) params.set('field',filters.field);
  if (filters.place) params.set('place',filters.place);
  if (page > 1) params.set('page', String(Math.min(200, page)));
  const query = params.toString();
  return query ? '?' + query : '';
}

export type Offer = {
  id: string; title: string; detail: string; place?: string; employer?: string;
  verified?: boolean; featured?: boolean; mode?: string; employment?: string; deadline?: string;
};

export function readable(item: unknown, now: number): item is Offer {
  if (!item || typeof item !== 'object') return false;
  const r = item as Record<string, unknown>;
  return typeof r.id === 'string' && /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(r.id)
    && typeof r.title === 'string' && !!r.title.trim() && typeof r.detail === 'string'
    && ['place', 'employer', 'mode', 'employment'].every(k => r[k] == null || typeof r[k] === 'string')
    && (r.deadline === undefined || (typeof r.deadline === 'string' && Date.parse(r.deadline) > now));
}

export const fields = ['technology','design','marketing','writing','finance','administration','sales','construction','creative','education','health','hospitality','agriculture','transport','other'];

export type CvDraft = { want:string; phone:string; about:string; skills:string[]; other:string; jobs:{what:string;where:string;did:string}[] };
export function fromCv(cv: CvDraft) {
  const jobs = cv.jobs.map(j => [j.what, j.where, j.did].filter(Boolean).join(' · '));
  return {
    headline: cv.want.trim().slice(0,100),
    whatsapp: cv.phone.trim().slice(0,24),
    about: [cv.about, ...jobs].filter(Boolean).join('\n').slice(0,2000),
    skills: [...cv.skills, cv.other].filter(Boolean).join(', ').slice(0,500),
  };
}

export const jobUrl = (id:string) => /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(id) ? '/work/posts/' + id : '/work';

export function searchUrl(href: string, page=1) {
  if (!href.startsWith('/work?')) return '/work';
  const out = new URLSearchParams();
  const query = new URLSearchParams(href.slice(6));
  for (const key of ['q','kind','employment','field','remote','place']) {
    const value = query.get(key);
    if (value) out.set(key,value);
  }
  if (page > 1) out.set('page', String(Math.min(200, Math.floor(page))));
  return '/work?' + out.toString();
}
