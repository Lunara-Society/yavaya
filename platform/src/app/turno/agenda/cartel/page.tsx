import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import QRCode from 'qrcode';
import { signInPath } from '@/server/auth/sign-in-path';
import { db } from '@/server/db/client';
import { agendaOf } from '@/server/domains/turns/shop';
import { AppShell } from '@/ui/components/app-shell';
import { shellContext } from '@/ui/shell-context';
import { PrintIt } from '@/ui/turns/slips';
import '../../turno.css';

export const metadata: Metadata = { robots: { index: false } };
export const dynamic = 'force-dynamic';

/** The sign for the wall: whoever passes points their telephone at it and books (docs/TURNS.md). */
export default async function SignPage() {
  const { t, language, theme, member, userId } = await shellContext();
  if (!userId) redirect(await signInPath());
  const mine = await agendaOf(db(), userId);
  if (!mine) redirect('/turno/agenda');
  const qr = await QRCode.toString(mine.url, { type: 'svg', margin: 0, errorCorrectionLevel: 'Q', color: { dark: '#1b1206', light: '#fffaf0' } });
  return (
    <AppShell t={t} language={language} theme={theme} member={member}>
      <article className="tn is-sign">
        <div className="tn-poster"><h1>{mine.agenda.name}</h1><p>{t('turns.day.scan')}</p><div dangerouslySetInnerHTML={{ __html: qr }} /><p className="tn-url">{mine.url.slice(mine.url.indexOf('//') + 2)}</p></div>
        <p className="tn-do"><PrintIt label={t('turns.day.paper')} /></p>
      </article>
    </AppShell>
  );
}
