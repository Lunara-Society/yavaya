import { currentSession } from '@/server/auth/context';
import { getTranslator } from '@/i18n/server';
import { db } from '@/server/db/client';
import { interviews } from '@/server/domains/work/interviews';

export const dynamic = 'force-dynamic';
const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await currentSession();
  const { id } = await params;
  const headers = { 'Cache-Control': 'private, no-store' };
  const item = session && (await interviews(db(), session.user.userId)).find(m => m.applicationId === id);
  if (!item || item.status !== 'accepted' || item.startsAt <= new Date()) return new Response(null, { status: 404, headers });
  const { t } = await getTranslator();
  // No contact, job title or meeting links in a file that may sync to a shared calendar.
  const lines = ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Yavaya//Trabajo//EN','BEGIN:VEVENT',
    'UID:' + item.applicationId + '@yavaya.lat','DTSTAMP:' + stamp(item.updatedAt),'DTSTART:' + stamp(item.startsAt),
    'SUMMARY:Yavaya · ' + t('work.meet.title'), 'CLASS:PRIVATE','END:VEVENT','END:VCALENDAR',''];
  return new Response(lines.join('\r\n'), { headers: { ...headers, 'Content-Type': 'text/calendar; charset=utf-8', 'Content-Disposition': 'attachment; filename="Yavaya.ics"' } });
}
