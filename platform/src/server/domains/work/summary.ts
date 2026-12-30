import type { MessageKey, Translator } from '@/i18n';
import type { Executor } from '@/server/db/client';
import { placeByCode } from '@/server/domains/geography/places';
import { workSearch } from './search';
import { savedBoard, roxiMatches } from './desk';
import { interviews } from './interviews';
import { myApplications, myPosts, getProfile } from './service';

export async function workspace(db: Executor, userId: string, locale: string, t: Translator) {
  const [board, matches, applications, posts, meetings, profile] = await Promise.all([
    savedBoard(db, userId, locale), roxiMatches(db, userId, locale), myApplications(db, { userId, locale }),
    myPosts(db, { userId, locale }), interviews(db, userId), getProfile(db, userId),
  ]);
  const searches = await Promise.all(board.searches.map(async s => {
    const { filters, place, q } = workSearch(Object.fromEntries(new URL(s.href, 'https://yavaya.lat').searchParams));
    const town = place && place !== 'all' ? await placeByCode(db, place, locale) : null;
    const label = [q, filters.field && t(('work.field.' + filters.field) as MessageKey),
      filters.kind && t(('work.kind.' + filters.kind) as MessageKey),
      filters.employment && t(('work.employment.' + filters.employment) as MessageKey),
      town?.name, filters.remoteOnly && t('work.filter.remote')].filter(Boolean).join(' · ') || t('work.desk.all');
    return { ...s, label };
  }));
  const suggestions = matches.map(post => ({
    ...post, why: [t('work.desk.why', {field: t(('work.field.' + post.field) as MessageKey)}),
      t(('work.desk.' + post.reason) as MessageKey), post.keyword && t('work.desk.skill', { skill: post.keyword })].filter(Boolean).join(' · '),
  }));
  return { saved: board.saved, searches, suggestions, applications, posts, meetings, hasProfile: !!profile, hasSkills: !!profile?.skills };
}
