import { getTranslator } from '@/i18n/server';
import { workflowWords } from '@/i18n/workflows';
import { reportCsv } from '@/lib/roxi-workflows';
import { db } from '@/server/db/client';
import { businessAvailable, businessSummary, periodOf } from '@/server/domains/roxi/business';
import { memberClock } from '@/server/domains/roxi/world';
import { json, member, noStore } from '../../shared';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const { session, limited } = await member({ lookup: true });
  if (!session) return json({ ok: false, error: 'signed_out' }, 401);
  if (limited) return json({ ok: false, error: 'too_many' }, 429);
  if (!businessAvailable()) return json({ ok: false, error: 'not_available' }, 503);
  const period = new URL(request.url).searchParams.get('period');
  if (period !== 'day' && period !== 'week' && period !== 'month') return json({ ok: false, error: 'unknown_period' }, 400);
  // Never accept a member id from the client.
  const id = session.user.userId;
  const { today } = await memberClock(db(), id);
  const range = periodOf(today, period);
  const totals = await businessSummary(db(), id, range);
  const { locale } = await getTranslator();
  const words = workflowWords(locale);
  return new Response(reportCsv(words.columns, totals), {
    headers: { ...noStore, 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="yavaya-business-${range.from}_${range.to}.csv"`, 'X-Content-Type-Options': 'nosniff' },
  });
}
