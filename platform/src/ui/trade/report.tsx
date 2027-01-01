'use client';
import { words, format, type Results, day } from './core';
export function Report({
  data: d,
  days,
  onPeriod,
  en,
  categories,
}: {
  data: Results;
  days: number;
  onPeriod: (days: number) => void;
  en: boolean;
  categories: Record<string, string>;
}) {
  const t = words(en);
  return (
    <div className="tr-stack">
      <div className="tr-between">
        <small>
          {t('Desde', 'Since')} {day(d.start, en)}
        </small>
        <div className="tr-actions">
          {[7, 30, 90].map((n) => (
            <button key={n} aria-pressed={days === n} onClick={() => onPeriod(n)}>
              {n} {t('días', 'days')}
            </button>
          ))}
        </div>
      </div>
      <section className="tr-card tr-stack tr-hero">
        <span>{t('Ingresos confirmados', 'Confirmed revenue')}</span>
        <div className="tr-revenue">
          {d.revenue.length ? d.revenue.map((r) => <div key={r.currency}>{format(r.minor, r.currency)}</div>) : '—'}
        </div>
        <p>
          {d.sales} {t('ventas', 'sales')} · {d.quotes} {t('compras confirmadas por el cliente', 'buyer confirmations')} ·{' '}
          {d.orders} {t('pedidos entregados por YavayaGo', 'delivered YavayaGo orders')}
        </p>
        <small>
          {t(
            'No suma entregas pendientes, comisiones de envío ni acuerdos sin confirmar. Cada moneda se muestra por separado.',
            'Excludes pending deliveries, shipping fees and unconfirmed agreements. Each currency is kept separate.',
          )}
        </small>
      </section>
      <div className="tr-stats">
        {[
          [t('Visitas al perfil', 'Profile visits'), d.profile],
          [t('Vistas de productos', 'Product views'), d.views],
          [t('Clics a WhatsApp', 'WhatsApp clicks'), d.whatsapp],
          [t('Propuestas aceptadas', 'Accepted proposals'), d.accepted],
          [t('Compradores que repitieron', 'Repeat customers'), d.repeat],
          [t('Tratos por QR', 'QR handshakes'), d.meetings],
        ].map(([label, n]) => (
          <div className="tr-card" key={label}>
            <small>{label}</small>
            <strong>{n}</strong>
          </div>
        ))}
      </div>
      <small>
        {t(
          'Una vista o clic por visitante y anuncio al día. Los clics y tratos por QR no suman ingresos. Un cliente repite con dos compras confirmadas en el período.',
          'One view or click per visitor and item per day. Clicks and QR handshakes never add revenue. Repeat customers have at least two confirmed sales in the period.',
        )}
      </small>
      <section className="tr-card tr-stack">
        <h2>{t('Lo más vendido', 'Best sellers')}</h2>
        {d.top.length ? (
          d.top.map((r) => (
            <div key={r.name} className="tr-between tr-item">
              <span>{r.name}</span>
              <b>
                {r.quantity} {t('unid.', 'units')}
              </b>
            </div>
          ))
        ) : (
          <p>{t('Aquí aparecerán las unidades de las ventas confirmadas.', 'Confirmed sales will show here.')}</p>
        )}
      </section>
      <section className="tr-card tr-stack">
        <h2>{t('Tus anuncios', 'Your listings')}</h2>
        {d.products.length ? (
          d.products.map((r, i) => (
            <div key={i} className="tr-between tr-item">
              <span>{r.title}</span>
              <small>
                {r.views} {t('vistas', 'views')} · {r.clicks} WhatsApp
              </small>
            </div>
          ))
        ) : (
          <a href="/mercadito/mine">{t('Compartir mis anuncios', 'Share my listings')} →</a>
        )}
      </section>
      <section className="tr-card tr-stack">
        <h2>
          {t('Lo que buscan', 'Demand')} · {d.town || t('Todas las zonas', 'All areas')}
        </h2>
        <p>
          {t(
            'Solicitudes por categoría frente al período anterior. Se muestran a partir de tres compradores distintos.',
            'Requests by category vs the previous period. At least three distinct buyers are required.',
          )}
        </p>
        {d.demand.length ? (
          d.demand.map((r) => (
            <div className="tr-between tr-item" key={r.category}>
              <b>{categories[r.category]}</b>
              <span>
                {r.current} · {t('antes', 'previously')} {r.previous ?? '—'}
              </span>
            </div>
          ))
        ) : (
          <small>
            {t('Todavía no hay suficientes solicitudes para comparar.', 'There are not enough requests to compare yet.')}
          </small>
        )}
        <a href="/lo-busco">{t('Ver solicitudes', 'View requests')} →</a>
      </section>
    </div>
  );
}
