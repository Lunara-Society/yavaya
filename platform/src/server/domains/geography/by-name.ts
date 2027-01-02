import 'server-only';
import { and, eq, inArray } from 'drizzle-orm';
import type { Executor } from '@/server/db/client';
import { locations } from '@/server/db/schema';
import { plain } from '@/server/domains/roxi/guides/listen';
import { localizeName } from './service';

/**
 * The towns that people name in the middle of a sentence ("vivo en Nandaime"), by their name without accents. The search of
 * places (service.ts) needs to be given the name by itself; here nobody knows yet which words are one.
 *
 * Only departments, cities and towns: of the 49,000 villages there are 200 called San José, and many that are called like a
 * thing or a fruit, so a sentence would be full of places that nobody meant.
 */
export type Town = { code: string; name: string; country: string; level: 'state' | 'city' | 'town'; people: number; /** Latitude and longitude. A department has none. */ at?: readonly [number, number] };
export type Towns = ReadonlyMap<string, readonly Town[]>;

/** They change when somebody adds a country, which is a release. */
const KEPT_FOR = 6 * 60 * 60_000;
const kept = new Map<string, { until: number; towns: Promise<Towns> }>();

async function readAll(executor: Executor, locale: string): Promise<Towns> {
  const rows = await executor.select({ code: locations.code, name: locations.name, names: locations.names, level: locations.level, people: locations.population, latitude: locations.latitude, longitude: locations.longitude })
    .from(locations).where(and(eq(locations.isActive, true), inArray(locations.level, ['state', 'city', 'town'])));
  const towns = new Map<string, Town[]>();
  for (const { code, name, names, level, people, latitude, longitude } of rows) {
    const town: Town = { code, name: localizeName({ name, names }, locale), country: code.split('.')[1] ?? '', level: level as Town['level'], people: people ?? 0, ...(latitude !== null && longitude !== null ? { at: [latitude, longitude] as const } : {}) };
    for (const key of new Set([plain(name), ...Object.values(names).map(plain)])) towns.set(key, [...(towns.get(key) ?? []), town]);
  }
  return towns;
}

export function townsByName(executor: Executor, locale: string): Promise<Towns> {
  const now = Date.now();
  const known = kept.get(locale);
  if (known && known.until > now) return known.towns;
  const towns = readAll(executor, locale);
  kept.set(locale, { until: now + KEPT_FOR, towns });
  // What failed is asked for again the next time.
  towns.catch(() => kept.delete(locale));
  return towns;
}
