import 'server-only';
import { eq, lt, sql } from 'drizzle-orm';
import { z } from 'zod';
import { NEAR_RULES } from '@/config/business-rules';
import type { Database } from '@/server/db/client';
import { locations, nearEvents, nearLinks, nearPeople, sunriseWatchers, userProfiles, users } from '@/server/db/schema';
import { notify } from '@/server/domains/notifications/service';
import { memberClock } from '@/server/domains/roxi/world';
import { NEAR_NEWS } from './close';
import { sayHour } from './hour';

/**
 * "¿Estás bien?" (docs/NEAR.md). When the ground shook hard near somebody who has people of theirs in Yavaya, they are asked, and
 * one touch tells all of them. The networks fall when everybody calls at once; one short notice gets through.
 *
 * The earthquakes come from the public feed of the U.S. Geological Survey, some 15 or 20 minutes after they happen: it is
 * a question and never a warning, and it says so. Nobody is told that somebody is in danger, because nobody knows it.
 */
const R = NEAR_RULES.quake;
const MINUTE = 60_000;
export const QUAKES_URL = 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_hour.geojson';

const Feed = z.object({ features: z.array(z.object({ id: z.string().min(1).max(60), properties: z.object({ mag: z.number().nullable(), time: z.number(), type: z.string().nullish() }), geometry: z.object({ coordinates: z.array(z.number()).min(3) }) })) });
export type Quake = { id: string; /** In tenths. */ magnitude: number; latitude: number; longitude: number; km: number; happenedAt: Date };

/** Those that people of here felt, a short while ago, and how far. */
export function strongOnes(answer: unknown, now: Date): Quake[] {
  return Feed.parse(answer).features.flatMap(({ id, properties: { mag, time, type }, geometry: { coordinates } }): Quake[] => {
    const [longitude, latitude, depth] = coordinates as [number, number, number];
    const magnitude = Math.round((mag ?? 0) * 10);
    const km = R.km.find(({ from }) => magnitude >= from)?.km;
    if (!km || (type && type !== 'earthquake') || (depth > R.deepKm && magnitude < R.deepFrom)) return [];
    const { box } = R;
    if (latitude < box.south || latitude > box.north || longitude < box.west || longitude > box.east) return [];
    const ago = now.getTime() - time;
    return ago > R.lateMinutes * MINUTE || ago < -MINUTE ? [] : [{ id, magnitude, latitude, longitude, km, happenedAt: new Date(time) }];
  });
}

const EARTH_KM = 6371;
/** How far each place is from it, in kilometres, reckoned by the database. */
const awayFrom = ({ latitude, longitude }: Pick<Quake, 'latitude' | 'longitude'>) => sql<number>`(${EARTH_KM} * 2 * asin(sqrt(power(sin(radians(${locations.latitude} - ${latitude}) / 2), 2) + cos(radians(${latitude})) * cos(radians(${locations.latitude})) * power(sin(radians(${locations.longitude} - ${longitude}) / 2), 2))))`;

/** Asks everybody who lives near and has somebody to tell. Each earthquake once, whatever number of servers see it. */
export async function askAround(database: Database, quake: Quake, now = new Date()): Promise<number> {
  return database.transaction(async (tx) => {
    const [first] = await tx.insert(nearEvents).values(quake).onConflictDoNothing().returning({ id: nearEvents.id });
    if (!first) return 0;
    const away = awayFrom(quake);
    const near = await tx.select({ userId: users.id, place: locations.name, km: away }).from(users)
      .innerJoin(userProfiles, eq(userProfiles.userId, users.id)).innerJoin(locations, eq(locations.id, userProfiles.locationId))
      .where(sql`${users.status} not in ('banned', 'deactivated') and ${locations.latitude} is not null and ${away} <= ${quake.km}
        and (exists (select 1 from ${nearPeople} p where p.owner_user_id = ${users.id}) or exists (select 1 from ${sunriseWatchers} w where w.owner_user_id = ${users.id}))`);
    if (!near.length) return 0;
    const asked = await notify(tx, await Promise.all(near.map(async ({ userId, place }) => ({
      ...NEAR_NEWS, userId, type: 'near.shaken', titleKey: 'near.notify.shaken', bodyKey: 'near.notify.shaken_body', dedupeKey: `near-shaken:${quake.id}`,
      params: { strong: (quake.magnitude / 10).toFixed(1), place, hour: sayHour(quake.happenedAt, (await memberClock(tx, userId, now)).timeZone) },
    }))));
    for (const { userId } of near) await tx.update(nearLinks).set({ askedAt: now, askedAbout: quake.id }).where(eq(nearLinks.userId, userId));
    await tx.update(nearEvents).set({ asked }).where(eq(nearEvents.id, quake.id));
    return asked;
  });
}

const ask = async (): Promise<unknown> => {
  const answer = await fetch(QUAKES_URL, { signal: AbortSignal.timeout(15_000), cache: 'no-store', headers: { 'user-agent': 'Yavaya (https://yavaya.lat)' } });
  if (!answer.ok) throw new Error(`USGS answered ${answer.status}`);
  return answer.json();
};
/** By the clock, every couple of minutes. */
export async function quakesUpkeep(database: Database, now = new Date(), feed: () => Promise<unknown> = ask): Promise<{ seen: number; asked: number }> {
  const strong = strongOnes(await feed(), now);
  let asked = 0;
  for (const quake of strong) asked += await askAround(database, quake, now);
  await database.delete(nearEvents).where(lt(nearEvents.createdAt, new Date(now.getTime() - R.keepDays * 24 * 60 * MINUTE)));
  return { seen: strong.length, asked };
}
