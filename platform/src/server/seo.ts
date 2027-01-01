import 'server-only';
import { headers } from 'next/headers';
import { searchAlternates } from '@/config/search-index';
import { and, eq, sql } from 'drizzle-orm';
import { db } from '@/server/db/client';
import { locations } from '@/server/db/schema';

/** The one public origin. Every canonical URL, sitemap entry and share card uses it. */
export function siteUrl(): string {
  return (process.env.APP_URL ?? 'https://yavaya.lat').replace(/\/$/, '');
}

/**
 * The day on which the words or the look of the site's own pages last changed for whoever reads them. Google reads a page again
 * when it sees a newer date here, and stops believing the field if it moves without a reason: so it is written by hand, when
 * the pages change, and never taken from a deploy or from the clock. Afterwards, `scripts/tell-search.ts` (docs/VOICE.md).
 */
export const PAGES_CHANGED = '2027-01-01';

/** The countries Yavaya serves, from the geography rows: never a list in code. */
export async function servedCountryNames(): Promise<string[]> {
  try {
    const rows = await db()
      .select({ name: locations.name })
      .from(locations)
      .where(and(eq(locations.level, 'country'), sql`${locations.isoCode} is not null`));
    return rows.map((row) => row.name).sort();
  } catch {
    return [];
  }
}

/** Explicit canonical paths (for normalized slugs) still carry the address's language. */
export async function publicAlternates(path: string) {
  return searchAlternates(path, (await headers()).get('x-lang'));
}
