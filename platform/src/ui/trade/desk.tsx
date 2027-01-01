'use client';
import { useEffect, useRef, useState } from 'react';
import { PlacePicker, type PlacePickerLabels } from '@/ui/components/place-picker';
import {
  words,
  format,
  post,
  when,
  day,
  type Mode,
  type Results,
  type BoardView,
  type QuoteView,
  type Wanted,
  type Send,
} from './core';
import { QuoteCard } from './card';
import { Report } from './report';
import { Publish, Composer } from './forms';

type Edit = { mode: 'publish' | 'compose'; request?: Wanted; quote?: QuoteView };
export function Desk({
  categories,
  labels,
  mode,
  en,
  focus,
  seed,
}: {
  categories: Record<string, string>;
  labels: PlacePickerLabels;
  mode: Mode;
  en: boolean;
  focus?: string;
  seed?: string;
}) {
  const t = words(en),
    market = mode === 'board';
  const [data, load] = useState<BoardView>(),
    [report, show] = useState<Results>();
  const [days, period] = useState(30),
    [version, reload] = useState(0);
  const [edit, editing] = useState<Edit | null>(market && seed ? { mode: 'publish' } : null),
    [mine, own] = useState(false),
    [inbox, filter] = useState('all');
  const [busy, setBusy] = useState(false),
    [loading, wait] = useState(true);
  const [error, tell] = useState(''),
    [message, say] = useState(''),
    [selected, select] = useState(focus);
  const [query, search] = useState(''),
    [offset, page] = useState(0);
  const lock = useRef(false);
  const upper = () => document.getElementById('tr-top')?.scrollIntoView({ block: 'start' });
  function form(v: Edit | null) {
    editing(v);
    tell('');
    say('');
    upper();
  }
  useEffect(() => {
    let current = true;
    wait(true);
    tell('');
    void (async () => {
      try {
        const r = await fetch(
          '/api/trade?view=' +
            mode +
            '&days=' +
            days +
            '&offset=' +
            offset +
            '&focus=' +
            encodeURIComponent(selected || '') +
            '&' +
            query,
          { cache: 'no-store' },
        );
        const value = await r.json();
        if (!current) return;
        if (!value.ok) {
          tell(value.message);
          return;
        }
        if (mode === 'results') show(value);
        else load(value);
      } catch {
        if (current) tell(words(en)('No pudimos cargar tus datos.', 'Could not load your data.'));
      } finally {
        if (current) wait(false);
      }
    })();
    return () => {
      current = false;
    };
  }, [mode, days, version, query, offset, selected, en]);
  const send: Send = async (cmd, files) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    tell('');
    say('');
    try {
      const result = await post(cmd, files);
      if (!result.ok) {
        tell(result.message);
        return;
      }
      if (cmd.action === 'publish') {
        own(true);
        say(
          t('Solicitud publicada. Te avisaremos cuando llegue una oferta.', 'Request published. We will notify you of offers.'),
        );
      } else if (cmd.action === 'quote' && market) {
        say(t('Oferta enviada. Puedes seguirla en Cotizaciones.', 'Offer sent. Follow it in Quotes.'));
      } else if (cmd.action === 'quote') {
        filter('all');
        select(result.id);
        say(
          t(
            'Propuesta lista. Comparte el enlace actualizado con tu cliente.',
            'Ready. Share the latest link with your customer.',
          ),
        );
      } else say(t('Se guardó el cambio.', 'Saved.'));
      editing(null);
      reload((n) => n + 1);
      upper();
    } catch {
      tell(t('No se pudo verificar el cambio. Actualiza antes de intentar otra vez.', 'Check the latest status before retrying.'));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  const base = { send, busy, t, cancel: () => form(null) };
  const offers = data?.offers || [];
  const visible = offers.filter(
    (q) =>
      inbox === 'all' ||
      (inbox === 'orders'
        ? ['scheduled', 'delivered', 'accepted', 'confirmed'].includes(q.state)
        : inbox === 'sent'
          ? q.seller
          : !q.seller),
  );
  const requests = data?.requests.filter((r) => r.own === mine) || [];
  const card = (q: QuoteView) => (
    <QuoteCard
      key={q.id + q.state + q.revision}
      q={q}
      en={en}
      busy={busy}
      send={send}
      highlight={q.id === selected}
      edit={() => form({ mode: 'compose', quote: q })}
    />
  );
  return (
    <div id="tr-top" aria-busy={busy || loading}>
      {error && (
        <div role="alert">
          {error} <button onClick={() => reload((n) => n + 1)}>{t('Actualizar', 'Refresh')}</button>
        </div>
      )}
      {message && (
        <p className="tr-saved" role="status">
          {message}
        </p>
      )}
      {loading && !data && !report && <p role="status">{t('Cargando…', 'Loading…')}</p>}
      {report && <Report data={report} days={report.days} onPeriod={period} en={en} categories={categories} />}
      {data &&
        (edit ? (
          edit.mode === 'publish' ? (
            <Publish {...base} categories={categories} labels={labels} initial={data.locationId} seed={seed} />
          ) : data.hasPhone ? (
            <Composer {...base} request={edit.request} quote={edit.quote} />
          ) : (
            <div className="tr-card tr-stack">
              <h2>{t('Conecta tu WhatsApp', 'Connect WhatsApp')}</h2>
              <p>{t('Solo se mostrará al cliente que acepte tu propuesta.', 'Only a customer who accepts can see it here.')}</p>
              <div className="tr-actions">
                <a className="tr-btn tr-gold" href="/mercadito/mine">
                  {t('Configurar en Mis anuncios', 'Set up in My listings')}
                </a>
                <button onClick={base.cancel}>{t('Volver', 'Back')}</button>
              </div>
            </div>
          )
        ) : (
          <div className="tr-stack">
            <div className="tr-between">
              <button className="tr-gold" onClick={() => form({ mode: market ? 'publish' : 'compose' })}>
                {market ? t('+ Pedir ofertas', '+ Request offers') : t('+ Nueva cotización', '+ New quote')}
              </button>
              <button disabled={loading} onClick={() => reload((n) => n + 1)}>
                {t('Actualizar', 'Refresh')}
              </button>
            </div>
            {market ? (
              <>
                <div className="tr-actions">
                  <button aria-pressed={!mine} onClick={() => own(false)}>
                    {t('Para ofrecer', 'Open requests')}
                  </button>
                  <button aria-pressed={mine} onClick={() => own(true)}>
                    {t('Mis solicitudes', 'My requests')}
                  </button>
                </div>
                {!mine && (
                  <form
                    className="tr-filter"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const f = new FormData(e.currentTarget);
                      search(
                        new URLSearchParams({
                          town: String(f.get('town') || ''),
                          category: String(f.get('category') || ''),
                          q: String(f.get('q') || ''),
                        }).toString(),
                      );
                      page(0);
                      reload((n) => n + 1);
                    }}
                  >
                    <input
                      name="q"
                      aria-label={t('Buscar', 'Search')}
                      maxLength={64}
                      placeholder={t('Producto o servicio', 'Product or service')}
                    />
                    <select name="category" aria-label={t('Categoría', 'Category')}>
                      <option value="">{t('Todo', 'All categories')}</option>
                      {Object.entries(categories).map(([k, n]) => (
                        <option key={k} value={k}>
                          {n}
                        </option>
                      ))}
                    </select>
                    <div className="tr-place">
                      <PlacePicker name="town" labels={labels} />
                    </div>
                    <button>{t('Buscar', 'Search')}</button>
                  </form>
                )}
                {!loading && !requests.length && (
                  <div className="tr-card tr-stack">
                    <h2>
                      {mine
                        ? t('¿Qué te hace falta?', 'What do you need?')
                        : t('Sin solicitudes abiertas aquí', 'No open requests here')}
                    </h2>
                    <p>
                      {mine
                        ? t(
                            'Pide ofertas sin publicar tu nombre ni tu número.',
                            'Get offers without posting your name or number.',
                          )
                        : t(
                            'Prueba otra zona o categoría. También puedes pedir algo que no encuentras en Mercadito.',
                            'Try another area or category, or request an item you could not find in Mercadito.',
                          )}
                    </p>
                  </div>
                )}
                {requests.map((r) => {
                  const group = offers
                    .filter((q) => q.requestId === r.id)
                    .sort(
                      (a, b) =>
                        Number(a.expired || a.state !== 'pending') - Number(b.expired || b.state !== 'pending') ||
                        a.totalMinor - b.totalMinor,
                    );
                  return (
                    <section key={r.id} className="tr-card tr-stack">
                      <div className="tr-between">
                        <span className="tr-tag">{categories[r.category]}</span>
                        <small>
                          {r.town} · {r.open ? when(r.expiresAt, en) : t('Cerrada', 'Closed')}
                        </small>
                      </div>
                      <div className="tr-between">
                        <h2>{r.title}</h2>
                        <b className="tr-price">
                          {r.budgetMinor ? format(r.budgetMinor, r.currency) : t('A convenir', 'Open budget')}
                        </b>
                      </div>
                      {r.details && <p>{r.details}</p>}
                      {!mine &&
                        (!group.length ? (
                          <div>
                            <button onClick={() => form({ mode: 'compose', request: r })}>
                              {t('Hacer una oferta', 'Make an offer')} →
                            </button>
                          </div>
                        ) : (
                          <a href={'/cotizaciones?focus=' + group[0]!.id}>{t('Ver mi oferta', 'My offer')} →</a>
                        ))}
                      {mine && (
                        <>
                          <div className="tr-between">
                            <strong>
                              {group.length} {t('propuestas', 'proposals')}
                            </strong>
                            {r.open && (
                              <button
                                disabled={busy}
                                onClick={() => {
                                  if (
                                    window.confirm(
                                      t(
                                        '¿Cerrar la solicitud y todas las ofertas pendientes?',
                                        'Close this request and all pending offers?',
                                      ),
                                    )
                                  )
                                    void send({ action: 'close', id: r.id });
                                }}
                              >
                                {t('Cerrar solicitud', 'Close request')}
                              </button>
                            )}
                          </div>
                          {group.length > 1 && (
                            <div className="tr-compare">
                              {group.map((q) => (
                                <a key={q.id} href={'#q-' + q.id}>
                                  {q.name}
                                  <b>{format(q.totalMinor, q.currency)}</b>
                                  <small>
                                    {day(q.delivery, en)} · ★ {q.score}
                                  </small>
                                </a>
                              ))}
                            </div>
                          )}
                          {group.map(card)}
                        </>
                      )}
                    </section>
                  );
                })}
                {!mine && (
                  <div className="tr-actions">
                    {offset > 0 && (
                      <button
                        onClick={() => {
                          page(offset - 40);
                          upper();
                        }}
                      >
                        {t('Anterior', 'Previous')}
                      </button>
                    )}
                    {data.more && (
                      <button
                        onClick={() => {
                          page(offset + 40);
                          upper();
                        }}
                      >
                        {t('Siguiente', 'Next')}
                      </button>
                    )}
                  </div>
                )}
              </>
            ) : (
              <>
                <div className="tr-actions">
                  {Object.entries({
                    all: t('Todas', 'All'),
                    sent: t('Enviadas', 'Sent'),
                    received: t('Recibidas', 'Received'),
                    orders: t('Pedidos', 'Orders'),
                  }).map(([key, label]) => (
                    <button key={key} aria-pressed={inbox === key} onClick={() => filter(key)}>
                      {label}
                    </button>
                  ))}
                </div>
                {!visible.length && !loading && (
                  <div className="tr-card tr-stack">
                    <h2>{t('Sin propuestas en esta vista', 'No proposals in this view')}</h2>
                    <p>
                      {t(
                        'Crea una cotización con fotos y precios. El cliente puede responder desde un enlace.',
                        'Create an itemized quote with photos. Customers can reply using a link.',
                      )}
                    </p>
                    <a href="/lo-busco">{t('Buscar solicitudes', 'Find requests')} →</a>
                  </div>
                )}
                {visible.map(card)}
              </>
            )}
          </div>
        ))}
      {busy && (
        <div className="tr-toast" role="status">
          {t('Guardando…', 'Saving…')}
        </div>
      )}
      {edit && error && <p role="alert">{error}</p>}
    </div>
  );
}
