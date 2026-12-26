import { db } from '@/server/db/client';
import { slipUrl } from '@/server/domains/turns/base';
import { readSlip } from '@/server/domains/turns/customer';
import { calendarFile } from '@/ui/turns/calendar';

/** The turn, for the calendar of the telephone: it rings an hour before, without an account (docs/TURNS.md). */
export async function GET(_: Request, { params }: { params: Promise<{ code: string }> }): Promise<Response> {
  const { code } = await params;
  const slip = await readSlip(db(), code);
  if (!slip || slip.state !== 'booked') return new Response(null, { status: 404 });
  const file = calendarFile({ id: slip.code, startsAt: slip.startsAt, endsAt: slip.endsAt, title: `${slip.service} · ${slip.shop.name}`, where: [slip.shop.name, slip.shop.corner, slip.shop.place].filter(Boolean).join(', '), url: slipUrl(slip.code), madeAt: new Date() });
  return new Response(file, { headers: { 'content-type': 'text/calendar; charset=utf-8', 'content-disposition': 'attachment; filename="turno.ics"', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } });
}
