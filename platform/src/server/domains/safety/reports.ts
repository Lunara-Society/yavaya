import 'server-only';
import { randomUUID } from 'node:crypto';
import { and, eq, inArray, sql } from 'drizzle-orm';
import type { Executor } from '@/server/db/client';
import { companyCompanions, companyRequests, moderationActions, reports, tickets, todayNotices, sharedBuys, turnAgendas, users } from '@/server/db/schema';
import { SAFETY_RULES } from '@/config/business-rules';
import { errors } from '@/server/errors';
import { recordAudit } from '@/server/domains/audit/service';
import { requirePermission, type AuthContext } from '@/server/domains/access/authorize';
import { formatYayId } from '@/server/domains/identity/yay-id';
import { reportProfile } from '@/server/domains/identity/profile-reports';
import { reportListing } from '@/server/domains/mercadito/moderation';
import { reportBoardPost } from '@/server/domains/boards/service';
import { reportVideo } from '@/server/domains/mirador/videos';
import { OPEN_TICKET_STATUSES, openTicketFor, type TicketCategory } from '@/server/domains/moderation/tickets';
import { notify } from '@/server/domains/notifications/service';
import { memberByYayId } from './blocks';

/**
 * "Reportar", the same everywhere in the app: a post, a person, something
 * Roxi said, or someone met through "No vas solo".
 *
 * Google Play asks this of every app where people publish, and of every app
 * with an artificial intelligence that talks. Each report lands in the queue
 * that already handles its subject; what had no queue (Roxi and "No vas
 * solo") has one here, at /admin/app.
 */

export const REPORT_KINDS = ['listing', 'post', 'member', 'video', 'roxi', 'company_request', 'companion', 'today', 'turns', 'together'] as const;
export type ReportKind = (typeof REPORT_KINDS)[number];

/** The five reasons the app offers. `danger` is for somebody who could be hurt, and goes first in every queue. */
export const REPORT_REASONS = ['scam', 'harassment', 'danger', 'spam', 'other'] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

const URGENT: readonly ReportReason[] = ['scam', 'harassment', 'danger'];
const CATEGORY: Record<ReportReason, Extract<TicketCategory, 'scam' | 'harassment' | 'spam' | 'other'>> = { scam: 'scam', harassment: 'harassment', danger: 'other', spam: 'spam', other: 'other' };

/** What this queue covers, as tickets name it. */
const SUBJECTS = { roxi: 'roxi_reply', company_request: 'company_request', companion: 'company_companion', today: 'today_notice', turns: 'turn_agenda', together: 'shared_buy' } as const;
type OwnKind = keyof typeof SUBJECTS;
const DISTRICT = 'app';

export type ReportInput = { kind: unknown; id: unknown; reason: unknown; note: unknown; quote?: unknown };

/** Somebody the reporter really met through a request: the only way to report one of the two. */
async function companyParty(tx: Executor, requestId: string, reporterId: string) {
  const [row] = await tx
    .select({ id: companyRequests.id, requester: companyRequests.requesterUserId, companion: companyRequests.companionUserId })
    .from(companyRequests)
    .where(sql`${companyRequests.id}::text = ${requestId}`)
    .limit(1);
  if (!row || (row.requester !== reporterId && row.companion !== reporterId)) throw errors.notFound('company_request');
  return row;
}

async function openOwn(tx: Executor, params: { kind: OwnKind; subjectId: string; reporterId: string; reason: ReportReason; description: string | null }): Promise<{ ticketCode: string; duplicate: boolean }> {
  const subjectType = SUBJECTS[params.kind];
  const [already] = await tx
    .select({ code: tickets.code })
    .from(reports)
    .innerJoin(tickets, eq(tickets.id, reports.ticketId))
    .where(and(eq(reports.subjectType, subjectType), eq(reports.subjectId, params.subjectId), eq(reports.reporterUserId, params.reporterId), inArray(tickets.status, [...OPEN_TICKET_STATUSES])))
    .limit(1);
  if (already) return { ticketCode: already.code, duplicate: true };
  const category = CATEGORY[params.reason];
  const ticketId = await openTicketFor(tx, { subjectType, subjectId: params.subjectId, category, priority: URGENT.includes(params.reason) ? 'high' : 'normal' });
  await tx.insert(reports).values({ reporterUserId: params.reporterId, subjectType, subjectId: params.subjectId, district: DISTRICT, category, description: params.description, evidence: [], ticketId });
  await recordAudit(tx, { actorType: 'user', actorUserId: params.reporterId, action: 'safety.reported', subjectType, subjectId: params.subjectId, metadata: { reason: params.reason, ticketId } });
  const [ticket] = await tx.select({ code: tickets.code }).from(tickets).where(eq(tickets.id, ticketId));
  return { ticketCode: ticket!.code, duplicate: false };
}

/** Sends one report where it belongs. */
export async function report(tx: Executor, reporterId: string, input: ReportInput): Promise<{ ticketCode: string; duplicate: boolean }> {
  const kind = REPORT_KINDS.find((item) => item === input.kind);
  const reason = REPORT_REASONS.find((item) => item === input.reason);
  if (!kind || !reason) throw errors.validation('safety.error.report');
  const note = typeof input.note === 'string' ? input.note.trim().slice(0, SAFETY_RULES.noteMaxLength) : '';
  const id = typeof input.id === 'string' ? input.id.trim().slice(0, SAFETY_RULES.idMaxLength) : '';
  // The other queues have no word for danger; it is said first, where a moderator reads.
  const description = [reason === 'danger' ? '[PELIGRO]' : '', note].filter(Boolean).join(' ') || null;
  const category = CATEGORY[reason];

  const send: Record<ReportKind, () => Promise<{ ticketCode: string; duplicate: boolean }>> = {
    listing: () => reportListing(tx, { listingId: id, reporterUserId: reporterId, category, description }),
    post: () => reportBoardPost(tx, { postId: id, reporterUserId: reporterId, category, description }),
    video: () => reportVideo(tx, { userId: reporterId, videoId: id, category: category === 'spam' ? 'other' : category, description }),
    member: async () => {
      const member = await memberByYayId(tx, id);
      if (!member) throw errors.notFound('user');
      return reportProfile(tx, { profileUserId: member.id, reporterUserId: reporterId, category, description });
    },
    roxi: () => {
      // What she said is the evidence. It arrives from the reporter's own screen, so it is kept as their word.
      const quote = typeof input.quote === 'string' ? input.quote.trim().slice(0, SAFETY_RULES.quoteMaxLength) : '';
      if (!quote) throw errors.validation('safety.error.report');
      return openOwn(tx, { kind: 'roxi', subjectId: randomUUID(), reporterId, reason, description: [`«${quote}»`, description].filter(Boolean).join(' — ') });
    },
    company_request: async () => {
      const row = await companyParty(tx, id, reporterId);
      return openOwn(tx, { kind: 'company_request', subjectId: row.id, reporterId, reason, description });
    },
    companion: async () => {
      const row = await companyParty(tx, id, reporterId);
      if (!row.companion || row.companion === reporterId) throw errors.notFound('company_companion');
      return openOwn(tx, { kind: 'companion', subjectId: row.companion, reporterId, reason, description });
    },
    today: async () => {
      const [row] = await tx.select({ id: todayNotices.id }).from(todayNotices).where(sql`${todayNotices.id}::text = ${id}`).limit(1);
      if (!row) throw errors.notFound('today_notice');
      return openOwn(tx, { kind: 'today', subjectId: row.id, reporterId, reason, description });
    },
    turns: async () => {
      const [row] = await tx.select({ id: turnAgendas.id }).from(turnAgendas).where(sql`${turnAgendas.id}::text = ${id}`).limit(1);
      if (!row) throw errors.notFound('turn_agenda');
      return openOwn(tx, { kind: 'turns', subjectId: row.id, reporterId, reason, description });
    },
    together: async () => {
      const [row] = await tx.select({ id: sharedBuys.id }).from(sharedBuys).where(sql`${sharedBuys.id}::text = ${id}`).limit(1);
      if (!row) throw errors.notFound('shared_buy');
      return openOwn(tx, { kind: 'together', subjectId: row.id, reporterId, reason, description });
    },
  };
  return send[kind]();
}

export type AppQueueItem = {
  ticketId: string;
  code: string;
  subject: OwnKind;
  priority: string;
  createdAt: Date;
  /** Who it is about, when it is about a person. */
  member: { name: string; yayId: string } | null;
  reports: Array<{ category: string; description: string | null }>;
};

const kindOf = (subjectType: string): OwnKind => (Object.keys(SUBJECTS) as OwnKind[]).find((key) => SUBJECTS[key] === subjectType) ?? 'roxi';

export async function appQueue(executor: Executor, actor: AuthContext | null): Promise<AppQueueItem[]> {
  await requirePermission(executor, actor, 'moderation.queue.read');
  const rows = await executor
    .select({
      ticketId: tickets.id,
      code: tickets.code,
      subjectType: tickets.subjectType,
      priority: tickets.priority,
      createdAt: tickets.createdAt,
      name: users.displayName,
      yayId: users.yayId,
    })
    .from(tickets)
    .leftJoin(
      users,
      sql`${users.id}::text = case ${tickets.subjectType}
        when ${SUBJECTS.companion} then ${tickets.subjectId}
        when ${SUBJECTS.today} then (select n.author_user_id::text from today_notices n where n.id::text = ${tickets.subjectId})
        when ${SUBJECTS.turns} then (select a.owner_user_id::text from turn_agendas a where a.id::text = ${tickets.subjectId})
        when ${SUBJECTS.together} then (select b.owner_user_id::text from shared_buys b where b.id::text = ${tickets.subjectId})
        when ${SUBJECTS.company_request} then (select r.requester_user_id::text from company_requests r where r.id::text = ${tickets.subjectId})
      end`,
    )
    .where(and(inArray(tickets.subjectType, Object.values(SUBJECTS)), inArray(tickets.status, [...OPEN_TICKET_STATUSES])))
    .orderBy(sql`(${tickets.priority} in ('high', 'urgent')) desc`, tickets.createdAt)
    .limit(SAFETY_RULES.queueLimit);
  const ids = rows.map((row) => row.ticketId);
  const said = ids.length ? await executor.select({ ticketId: reports.ticketId, category: reports.category, description: reports.description }).from(reports).where(inArray(reports.ticketId, ids)) : [];
  return rows.map((row) => ({
    ticketId: row.ticketId,
    code: row.code,
    subject: kindOf(row.subjectType),
    priority: row.priority,
    createdAt: row.createdAt,
    member: row.name && row.yayId ? { name: row.name, yayId: formatYayId(row.yayId) } : null,
    reports: said.filter((item) => item.ticketId === row.ticketId).map(({ category, description }) => ({ category, description })),
  }));
}

export const APP_DECISIONS = ['dismiss', 'act'] as const;
export type AppDecision = (typeof APP_DECISIONS)[number];

/**
 * - dismiss: nothing to correct.
 * - act: a request is closed; a notice of "Hoy cerca de ti", an agenda of "Reserva tu turno" or a sack of "Compremos juntos" is taken down; a companion can no longer offer company, and
 *   whoever was waiting for them can choose somebody else; something Roxi
 *   said is noted for her instructions. The member's account is a separate
 *   decision, at /admin/members.
 */
export async function resolveAppTicket(tx: Executor, params: { actor: AuthContext | null; ticketId: string; decision: AppDecision; note: string | null }): Promise<void> {
  const actor = await requirePermission(tx, params.actor, 'moderation.content.remove');
  const [ticket] = await tx
    .select({ id: tickets.id, subjectType: tickets.subjectType, subjectId: tickets.subjectId, status: tickets.status })
    .from(tickets)
    .where(and(eq(tickets.id, params.ticketId), inArray(tickets.subjectType, Object.values(SUBJECTS))))
    .limit(1)
    .for('update');
  if (!ticket) throw errors.notFound('ticket');
  if (!(OPEN_TICKET_STATUSES as readonly string[]).includes(ticket.status)) throw errors.conflict('moderation.error.closed');
  const acted = params.decision === 'act';
  // Nobody decides a report about themselves.
  if (ticket.subjectId === actor.userId) throw errors.forbidden('moderation.content.remove');

  if (acted && ticket.subjectType === SUBJECTS.companion) {
    await tx.update(companyCompanions).set({ active: false, barredAt: new Date(), updatedAt: new Date() }).where(eq(companyCompanions.userId, ticket.subjectId));
    const reopened = await tx
      .update(companyRequests)
      .set({ status: 'open', companionUserId: null, matchedAt: null })
      .where(and(eq(companyRequests.companionUserId, ticket.subjectId), eq(companyRequests.status, 'matched')))
      .returning({ id: companyRequests.id, userId: companyRequests.requesterUserId });
    await notify(tx, reopened.map((row) => ({ userId: row.userId, category: 'districts' as const, type: 'company.reopened', titleKey: 'notify.company.reopened', href: '/salud/compania', dedupeKey: `company.reopened:${row.id}:barred`, subjectId: row.id })));
  }
  if (acted && ticket.subjectType === SUBJECTS.company_request) {
    await tx
      .update(companyRequests)
      .set({ status: 'cancelled', endedAt: new Date() })
      .where(and(sql`${companyRequests.id}::text = ${ticket.subjectId}`, inArray(companyRequests.status, ['open', 'matched', 'here'])));
  }
  if (acted && ticket.subjectType === SUBJECTS.today) await tx.update(todayNotices).set({ state: 'removed' }).where(sql`${todayNotices.id}::text = ${ticket.subjectId}`);
  if (acted && ticket.subjectType === SUBJECTS.together) await tx.update(sharedBuys).set({ state: 'removed' }).where(sql`${sharedBuys.id}::text = ${ticket.subjectId}`);
  if (acted && ticket.subjectType === SUBJECTS.turns) await tx.update(turnAgendas).set({ state: 'removed', updatedAt: new Date() }).where(sql`${turnAgendas.id}::text = ${ticket.subjectId}`);
  await tx
    .update(tickets)
    .set({ status: acted ? 'resolved' : 'rejected', resolutionSummary: acted ? 'moderation.resolution.removed' : 'moderation.resolution.no_action', assignedTo: actor.userId, resolvedAt: new Date(), updatedAt: new Date() })
    .where(eq(tickets.id, ticket.id));
  await tx.insert(moderationActions).values({ ticketId: ticket.id, actorUserId: actor.userId, action: `app_${params.decision}`, internalNote: params.note });
  await recordAudit(tx, { actorType: 'admin', actorUserId: actor.userId, action: `moderation.app_${params.decision}`, subjectType: ticket.subjectType, subjectId: ticket.subjectId, metadata: { ticketId: ticket.id } });
}
