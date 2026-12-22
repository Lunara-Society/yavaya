import 'server-only';
import { sql } from 'drizzle-orm';
import { eq } from 'drizzle-orm';
import type { Executor } from '@/server/db/client';
import { barrioSignals, locations, users } from '@/server/db/schema';
import { BARRIO_SIGNAL_RULES } from '@/config/business-rules';
import { BARRIO_SERVICES, BARRIO_STATES, type BarrioService } from '@/config/barrio';
import { DomainError, errors } from '@/server/errors';
import { RATE_LIMITS, consumeRateLimit } from '@/server/security/rate-limit';

/**
 * "¿Se te fue la luz?" — live cuts of power, water and internet, told by the
 * neighbours themselves.
 *
 * Nothing is opened or closed. A cut is what the latest word of each
 * neighbour adds up to inside the last hours: while more say it is out than
 * say it is back, it is out. One person alone shows as "reported", several as
 * "confirmed", and old words stop counting by themselves. The pages say that
 * these are neighbours' reports, which Yavaya does not check.
 */

export type LiveCut = {
  service: BarrioService;
  placeCode: string;
  town: string;
  /** Neighbours whose latest word is that it is out, and that it is back. */
  out: number;
  back: number;
  confirmed: boolean;
  /** The first word of this cut that still counts. */
  since: string;
  /** What this member last said here, if anything. */
  mine: 'out' | 'back' | null;
};

export async function sendSignal(tx: Executor, userId: string, input: { service: unknown; state: unknown; placeCode: unknown }): Promise<void> {
  const service = BARRIO_SERVICES.find((item) => item === input.service);
  const state = BARRIO_STATES.find((item) => item === input.state);
  if (!service || !state || typeof input.placeCode !== 'string') throw errors.validation('barrio.error.signal');
  const [user] = await tx.select({ status: users.status }).from(users).where(eq(users.id, userId)).limit(1);
  if (user?.status !== 'active') throw new DomainError('forbidden', 'barrio.error.account');
  const [place] = await tx.select({ id: locations.id, active: locations.isActive }).from(locations).where(eq(locations.code, input.placeCode)).limit(1);
  if (!place?.active) throw errors.validation('barrio.error.town');
  await tx.insert(barrioSignals).values({ userId, service, state, locationId: place.id });
}

/** Counted outside the signal's own transaction, so a refused one still counts. */
export async function countSignal(executor: Executor, userId: string, service: unknown): Promise<void> {
  const rate = await consumeRateLimit(executor, RATE_LIMITS.barrioSignal, `${userId}:${String(service).slice(0, 12)}`);
  if (!rate.allowed) throw new DomainError('rate_limited', 'barrio.error.wait');
}

export async function liveCuts(executor: Executor, params: { viewerId: string | null; locale: string }): Promise<LiveCut[]> {
  const rows = (await executor.execute(sql`
    with recent as (
      select s.user_id, s.service, s.state, s.location_id, s.at,
             row_number() over (partition by s.user_id, s.service, s.location_id order by s.at desc) as newest
      from barrio_signals s
      where s.at > now() - (${BARRIO_SIGNAL_RULES.windowHours} * interval '1 hour')
    )
    select r.service, l.code as "placeCode", coalesce(l.names ->> ${params.locale}, l.name) as town,
           count(*) filter (where r.state = 'out')::int as "out",
           count(*) filter (where r.state = 'back')::int as "back",
           min(r.at) filter (where r.state = 'out') as since,
           max(case when r.user_id = ${params.viewerId}::uuid then r.state end) as mine
    from recent r join locations l on l.id = r.location_id
    where r.newest = 1
    group by r.service, l.code, l.names, l.name
    having count(*) filter (where r.state = 'out') > count(*) filter (where r.state = 'back')
    order by count(*) filter (where r.state = 'out') desc, min(r.at) desc
    limit ${BARRIO_SIGNAL_RULES.listLimit}`)) as unknown as Array<Omit<LiveCut, 'confirmed' | 'since'> & { since: Date | string }>;
  return rows.map((row) => ({ ...row, out: Number(row.out), back: Number(row.back), confirmed: Number(row.out) >= BARRIO_SIGNAL_RULES.confirmedBy, since: new Date(row.since).toISOString(), mine: row.mine ?? null }));
}
