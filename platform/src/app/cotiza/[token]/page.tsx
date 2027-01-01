import { currentSession } from '@/server/auth/context';
import { getTranslator } from '@/i18n/server';
import { guestQuote } from '@/server/domains/trade/views';
import { Guest } from '@/ui/trade/card';
import { words } from '@/ui/trade/core';
import { isDomainError } from '@/server/errors';
import '@/ui/trade/trade.css';
import '@/ui/plaza/trade.css';

export const dynamic = 'force-dynamic';
export const metadata = {
  title: 'Yavaya · Cotización',
  robots: { index: false, follow: false },
  referrer: 'no-referrer' as const,
};
export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const { locale } = await getTranslator();
  const en = locale === 'en',
    t = words(en);
  const actor = (await currentSession())?.user.userId ?? null;
  const q = await guestQuote(actor, token).catch((error) => {
    if (isDomainError(error)) return null;
    throw error;
  });
  if (!q)
    return (
      <main className="tr-shell">
        <div className="tr-wrap">
          <h1>Yavaya</h1>
          <p>
            {t(
              'Este enlace ya no está disponible. Pide al negocio el enlace más reciente o entra con la cuenta con la que respondiste.',
              'This link is unavailable. Ask for the latest one or sign in with the account you used to reply.',
            )}
          </p>
          <a className="tr-btn" href="/cotizaciones">
            {t('Mis cotizaciones', 'My quotes')}
          </a>
        </div>
      </main>
    );
  return (
    <main className="tr-shell">
      <div className="tr-wrap tr-stack">
        <a className="tr-back" href="/">
          YAVAYA
        </a>
        <h1>{t('Tu cotización', 'Your quote')}</h1>
        <Guest q={q} signed={!!actor} token={token} en={en} />
        <small>
          {t(
            'Enlace privado. No lo reenvíes. Yavaya no recibe dinero ni pide anticipos.',
            'Private link. Do not forward it. Yavaya does not handle payments or request deposits.',
          )}
        </small>
      </div>
    </main>
  );
}
