import { and, desc, isNotNull, sql, type SQL } from 'drizzle-orm';
import { SEARCH_RULES } from '@/config/business-rules';
import type { Executor } from '@/server/db/client';
import { locations } from '@/server/db/schema';
import { asCompared } from './fit';

/** What a search needs to know of the database: the names of where something is, the money of a place, and which words there are. */

/** The town, its department and its country, by name. For a query that has `locations` joined. */
export const placeNames = (): SQL<string> => sql<string>`concat_ws(' ', ${locations.name}, (select string_agg(wider.name, ' ') from ${locations} as wider where wider.code = any(${locations.path})))`;

/** The currency of the country a place is in: what "hasta 5000" is there. */
export async function localCoin(executor: Executor, code: string | null | undefined): Promise<string | undefined> {
  if (!code) return undefined;
  const [row] = await executor
    .select({ currency: locations.currencyCode })
    .from(locations)
    .where(and(isNotNull(locations.currencyCode), sql`(${locations.code} = ${code} or ${code} like ${locations.code} || '.%')`))
    .orderBy(desc(locations.depth))
    .limit(1);
  return row?.currency ?? undefined;
}

const [SHORTEST, LONGEST, MOST] = [4, 24, 20_000];
/** The words of the newest ads, the most used first. `ads`: a query with one column, "said", the newest first. Asked only when nothing fits. */
export async function wordsOf(executor: Executor, ads: SQL): Promise<string[]> {
  const rows = await executor.execute<{ word: string }>(sql`
    select word from (${ads} limit ${SEARCH_RULES.wordsFromNewest}) as newest, regexp_split_to_table(${asCompared(sql`newest.said`)}, '[^a-z0-9ñ]+') as word
    where length(word) between ${SHORTEST} and ${LONGEST} group by word order by count(*) desc, word limit ${MOST}`);
  return [...rows].map(({ word }) => word);
}
