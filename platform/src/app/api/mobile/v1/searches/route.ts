import type { MessageKey } from '@/i18n';
import { db } from '@/server/db/client';
import { LISTING_CATEGORIES } from '@/server/domains/mercadito/rules';
import { deleteSavedSearch, listSavedSearches, markSavedSearchSeen, saveSearch } from '@/server/domains/mercadito/service';
import { placeByCode } from '@/server/domains/geography/places';
import { forMember, textOf } from '../member';

export const dynamic = 'force-dynamic';

/** "Lo busco": what the member is waiting for somebody to sell. A match reaches them as an alert. */
export const GET = forMember(async ({ userId, locale, t }) => {
  const rows = await listSavedSearches(db(), userId);
  return {
    items: await Promise.all(
      rows.map(async (row) => ({
        id: row.id,
        query: row.query,
        category: row.category ? t(`mercadito.category.${row.category}` as MessageKey) : null,
        town: row.placeCode ? ((await placeByCode(db(), row.placeCode, locale))?.name ?? null) : null,
        fresh: row.newCount,
      })),
    ),
  };
});

/** { query, category?, placeCode? } keeps one; { seen: id } says its news was read. */
export const POST = forMember(async ({ userId, body }) => {
  if (typeof body.seen === 'string') return markSavedSearchSeen(db(), { userId, id: body.seen });
  const id = await db().transaction((tx) =>
    saveSearch(tx, { userId, query: textOf(body.query), category: LISTING_CATEGORIES.find((item) => item === body.category), placeCode: textOf(body.placeCode) || undefined }),
  );
  return { id };
});

export const DELETE = forMember(async ({ userId, body }) => db().transaction((tx) => deleteSavedSearch(tx, { userId, id: textOf(body.id) })));
