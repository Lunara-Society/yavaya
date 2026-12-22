import 'server-only';
import { sql } from 'drizzle-orm';
import type { Executor } from '@/server/db/client';
import { TOWN_LIGHT_RULES } from '@/config/business-rules';

/**
 * "Encendé tu pueblo": a town is dark on the map until somebody really
 * publishes there, and from then on it stays lit. The first sellers of each
 * town are its founders, by the order in which they published.
 *
 * Only what is or was really public counts: nothing a moderator removed, and
 * nothing registered as demonstration content.
 */

/** A post belongs to the settlement it was placed in, or the one around its neighbourhood. */
const TOWN = sql`join locations l on l.id = p.location_id
  join locations t on (t.id = l.id or t.code = any(l.path)) and t.level in ('city', 'town', 'village')`;
const real = (subject: string) => sql`not exists (select 1 from demo_content d where d.subject_id = p.id::text and d.subject_type = ${subject})`;

export type Light = { code: string; name: string; latitude: number | null; longitude: number | null; posts: number; founders: number };

export async function townLights(executor: Executor, locale: string): Promise<Light[]> {
  const rows = (await executor.execute(sql`
    with posts as (
      select t.id as town, p.seller_user_id as seller from mercadito_listings p ${TOWN} where p.status <> 'removed' and ${real('mercadito_listing')}
      union all select t.id, null from board_posts p ${TOWN} where p.status <> 'removed' and ${real('board_post')}
      union all select t.id, null from work_posts p ${TOWN} where p.status <> 'removed' and ${real('work_post')}
      union all select t.id, null from animals_lost_found p ${TOWN} where p.status <> 'removed' and ${real('animals_lost_found')}
      union all select t.id, null from services_requests p ${TOWN} where p.status <> 'removed' and ${real('services_request')}
      union all select t.id, null from mirador_videos p ${TOWN} where p.status = 'ready' and p.removed_at is null and p.published_at is not null
    )
    select t.code, coalesce(t.names ->> ${locale}, t.name) as name, t.latitude, t.longitude,
           count(*)::int as posts, least(count(distinct posts.seller), ${TOWN_LIGHT_RULES.foundersPerTown})::int as founders
    from posts join locations t on t.id = posts.town
    group by t.code, t.names, t.name, t.latitude, t.longitude
    order by count(*) desc
    limit ${TOWN_LIGHT_RULES.lightsLimit}`)) as unknown as Light[];
  return rows.map((row) => ({ ...row, posts: Number(row.posts), founders: Number(row.founders) }));
}

export type Founder = { town: string; number: number };

/** Where this member was among the first to sell, and which number they were. */
export async function founderOf(executor: Executor, userId: string, locale: string): Promise<Founder[]> {
  const rows = (await executor.execute(sql`
    with firsts as (
      select t.id as town, p.seller_user_id as seller, min(p.created_at) as at
      from mercadito_listings p ${TOWN} where p.status <> 'removed' and ${real('mercadito_listing')}
      group by t.id, p.seller_user_id
    ), numbered as (
      select town, seller, row_number() over (partition by town order by at, seller) as number from firsts
    )
    select coalesce(t.names ->> ${locale}, t.name) as town, n.number::int as number
    from numbered n join locations t on t.id = n.town
    where n.seller = ${userId}::uuid and n.number <= ${TOWN_LIGHT_RULES.foundersPerTown}
    order by n.number, t.name`)) as unknown as Founder[];
  return rows.map((row) => ({ town: row.town, number: Number(row.number) }));
}
