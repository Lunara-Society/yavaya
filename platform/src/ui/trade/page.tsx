import { SiteShell } from '@/ui/site/site-shell';
import { siteContext } from '@/ui/site/context';
import { loginHref } from '@/server/auth/return-path';
import { LISTING_CATEGORIES } from '@/server/domains/mercadito/rules';
import { placePickerLabels } from '@/ui/components/place-labels';
import { type Mode, words } from './core';
import { Desk } from './desk';
import './trade.css';
import '@/ui/plaza/trade.css';

export type PageProps = { searchParams: Promise<{ focus?: string; q?: string }> };
export async function TradePage({ mode, searchParams }: PageProps & { mode: Mode }) {
  const { c, t, language, locale, theme, member, userId } = await siteContext();
  const en = locale === 'en',
    say = words(en);
  const { focus, q } = await searchParams;
  const categories = Object.fromEntries(
    LISTING_CATEGORIES.map((key) => [key, t(('mercadito.category.' + key) as keyof typeof import('@/i18n/dictionaries/es').es)]),
  );
  const paths = { board: '/lo-busco', quotes: '/cotizaciones', results: '/mi-negocio/resultados' };
  const names = {
    board: say('Lo Busco', 'Wanted'),
    quotes: say('Cotizaciones', 'Quotes'),
    results: say('Resultados', 'Results'),
  };
  const lead = {
    board: say(
      'Pide lo que no encuentras. Compara precio, entrega y reputación.',
      'Ask for what you need. Compare prices, delivery and reputation.',
    ),
    quotes: say(
      'De la propuesta a la entrega. Comparte un enlace por WhatsApp.',
      'From quote to delivery. Share a link through WhatsApp.',
    ),
    results: say('Tus ventas, tus clientes y lo que buscan cerca de ti.', 'Your sales, your customers and local demand.'),
  };
  return (
    <SiteShell c={c} t={t} language={language} theme={theme} member={member} house="mercadito">
      <div className="tr-shell">
        <div className="tr-wrap">
          <a className="tr-back" href={mode === 'board' ? '/mercadito' : '/mi-negocio'}>
            ← {mode === 'board' ? 'Mercadito' : say('Mi negocio', 'My business')}
          </a>
          <h1>{names[mode]}</h1>
          <p>{lead[mode]}</p>
          <nav aria-label={say('Comercio', 'Business')}>
            {(Object.keys(paths) as Mode[]).map((k) => (
              <a key={k} href={paths[k]} aria-current={mode === k ? 'page' : undefined}>
                {names[k]}
              </a>
            ))}
          </nav>
          {userId ? (
            <Desk
              mode={mode}
              labels={placePickerLabels(t)}
              categories={categories}
              en={en}
              focus={typeof focus === 'string' ? focus : undefined}
              seed={typeof q === 'string' ? q : undefined}
            />
          ) : (
            <section className="tr-card tr-stack">
              <h2>
                {mode === 'board'
                  ? say('Tu número queda privado', 'Your number stays private')
                  : say('Un solo lugar para tu negocio', 'One place for your business')}
              </h2>
              <p>
                {mode === 'board'
                  ? say(
                      'Publica gratis con tu ciudad y tu presupuesto. Solo tú puedes comparar las ofertas que te lleguen.',
                      'Post for free with your town and budget. Only you can compare the offers you receive.',
                    )
                  : say('Entra para revisar tus propuestas y tus resultados.', 'Sign in to review your quotes and results.')}
              </p>
              <div>
                <a
                  className="tr-btn tr-gold"
                  href={loginHref(
                    paths[mode] +
                      (typeof q === 'string'
                        ? '?q=' + encodeURIComponent(q)
                        : typeof focus === 'string'
                          ? '?focus=' + encodeURIComponent(focus)
                          : ''),
                  )}
                >
                  {say('Entrar para continuar', 'Sign in to continue')} →
                </a>
              </div>
            </section>
          )}
        </div>
      </div>
    </SiteShell>
  );
}
