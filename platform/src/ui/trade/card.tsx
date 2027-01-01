'use client';
import { useState } from 'react';
import { format, words, post, states, when, lineKinds, type QuoteView, type Send, day } from './core';

export function QuoteCard({
  q,
  send,
  busy,
  en,
  edit,
  guest,
  login,
  highlight = false,
}: {
  q: QuoteView;
  send: Send;
  busy: boolean;
  en: boolean;
  edit?: () => void;
  guest?: string;
  login?: string;
  highlight?: boolean;
}) {
  const t = words(en);
  const [intent, set] = useState(''),
    [note, tell] = useState('');
  const up = !q.expired && q.state === 'pending',
    pending = !q.expired && (up || q.state === 'changes');
  const labels: Record<string, string> = {
    negotiate: t('Pedir cambios', 'Request changes'),
    accept: t('Aceptar', 'Accept'),
    decline: t('Rechazar', 'Decline'),
    withdraw: t('Retirar', 'Withdraw'),
    schedule: t('Programar pedido', 'Schedule order'),
    deliver: t('Marcar entregado', 'Mark delivered'),
    confirm: t('Confirmar compra', 'Confirm purchase'),
  };
  const decide = (k: string, accent = false) => (
    <button type="button" disabled={busy} className={accent ? 'tr-gold' : ''} onClick={() => set(k)}>
      {labels[k]}
    </button>
  );
  const share = q.share;
  return (
    <article id={'q-' + q.id} className={'tr-card tr-stack' + (highlight ? ' tr-highlight' : '')}>
      <div className="tr-between">
        <span className="tr-tag">{q.expired ? t('Vencida', 'Expired') : states(t)[q.state]}</span>
        <small>
          {q.requestId ? t('Oferta', 'Offer') : t('Cotización', 'Quote')} · {q.id.slice(0, 6).toUpperCase()} · v{q.revision}
        </small>
      </div>
      <div>
        <h2>{q.title}</h2>
        <div className="tr-by">
          {q.seller ? (
            t('Enviada por ti', 'Sent by you')
          ) : (
            <>
              <a href={'/members/' + q.yay} target="_blank" rel="noreferrer">
                {q.name} · {q.yay}
              </a>{' '}
              · {t('Reputación', 'Reputation')} {q.score} {q.verified && '· ' + t('Identidad verificada', 'Verified identity')}{' '}
              {q.trust === 'trust.status.new_member' && '· ' + t('Cuenta nueva', 'New member')}
            </>
          )}
        </div>
      </div>
      {!!q.photos.length && (
        <div className="tr-gallery">
          {q.photos.map((src, i) => (
            <a key={i} href={src} target="_blank" rel="noreferrer">
              <img src={src} loading="lazy" alt={q.title + ' ' + (i + 1)} />
            </a>
          ))}
        </div>
      )}
      {q.description && <p>{q.description}</p>}
      <div>
        {q.lines.map((l, i) => (
          <div className="tr-between tr-item" key={i}>
            <div>
              {l.name}
              <small>
                {lineKinds(t)[l.kind]} · {l.quantity} × {format(l.unitMinor, q.currency)}
              </small>
            </div>
            <strong>{format(l.unitMinor * l.quantity, q.currency)}</strong>
          </div>
        ))}
        <div className="tr-between tr-total">
          <b>Total</b>
          <strong className="tr-price">{format(q.totalMinor, q.currency)}</strong>
        </div>
      </div>
      <div className="tr-by">
        {t('Entrega hasta el', 'Deliver by')} {day(q.delivery, en)}
        {pending ? ' · ' + t('Vence', 'Expires') + ' ' + when(q.expiresAt, en) : ''}
      </div>
      {q.scheduledAt && (
        <b>
          {t('Pedido para el', 'Scheduled for')} {when(q.scheduledAt, en)}
        </b>
      )}
      {q.feedback && <blockquote>{q.feedback}</blockquote>}
      {q.whatsapp && (
        <a className="tr-btn" target="_blank" rel="noreferrer" href={q.whatsapp}>
          {t('Coordinar por WhatsApp', 'Coordinate via WhatsApp')}
        </a>
      )}
      {q.seller && share && q.state !== 'confirmed' && (
        <div className="tr-actions">
          <a
            className="tr-btn"
            href={'https://wa.me/?text=' + encodeURIComponent(q.title + ' · ' + format(q.totalMinor, q.currency) + '\n' + share)}
            rel="noreferrer"
            target="_blank"
          >
            WhatsApp ↗
          </a>
          <button
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(share);
                tell(t('Enlace copiado', 'Link copied'));
              } catch {
                tell(share);
              }
            }}
          >
            {t('Copiar enlace', 'Copy link')}
          </button>
        </div>
      )}
      {note && <p role="status">{note}</p>}
      {q.seller && q.state === 'delivered' && (
        <p>{t('Falta la confirmación del cliente.', 'Waiting for customer confirmation.')}</p>
      )}
      {!intent ? (
        <div className="tr-actions">
          {q.seller ? (
            <>
              {pending && q.state === 'changes' && edit && (
                <button className="tr-gold" onClick={edit}>
                  {t('Revisar y reenviar', 'Revise and resend')}
                </button>
              )}
              {pending && decide('withdraw')}
              {q.state === 'accepted' && decide('schedule', true)}
              {['scheduled', 'accepted'].includes(q.state) && decide('deliver')}
            </>
          ) : (
            <>
              {up && decide('accept', true)}
              {up && decide('negotiate')}
              {pending && decide('decline')}
              {q.state === 'delivered' &&
                (login ? (
                  <a className="tr-btn" href={login}>
                    {t('Entrar para confirmar la compra', 'Sign in to confirm purchase')}
                  </a>
                ) : (
                  decide('confirm', true)
                ))}
            </>
          )}
        </div>
      ) : (
        <form
          className="tr-stack tr-check"
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            const at = data.get('when');
            void send({
              action: intent,
              id: q.id,
              revision: q.revision,
              token: guest,
              feedback: data.get('feedback') || undefined,
              when: at ? new Date(String(at)).toISOString() : undefined,
            });
            set('');
          }}
        >
          {intent === 'negotiate' ? (
            <label>
              {t('¿Qué quieres cambiar?', 'What should change?')}
              <textarea name="feedback" required minLength={3} maxLength={350} autoFocus />
            </label>
          ) : intent === 'schedule' ? (
            <label>
              {t('Fecha y hora acordadas', 'Agreed date and time')}
              <input type="datetime-local" name="when" required />
            </label>
          ) : (
            <p>
              {
                (
                  {
                    accept:
                      t(
                        'Al aceptar podrás coordinar por WhatsApp. No se hará ningún cobro.',
                        'Accept to coordinate via WhatsApp. You will not be charged.',
                      ) +
                      (q.requestId
                        ? t(' Se cerrará tu solicitud y las demás ofertas.', ' This closes your request and other offers.')
                        : ''),
                    deliver: t(
                      'El cliente tendrá que confirmar que recibió el pedido.',
                      'The customer will need to confirm receipt.',
                    ),
                    confirm: t(
                      'Confirma solo si recibiste el pedido y pagaste el total acordado.',
                      'Confirm only if you received the order and paid the agreed total.',
                    ),
                    withdraw: t(
                      'El cliente ya no podrá aceptar esta propuesta.',
                      'The customer can no longer accept this proposal.',
                    ),
                    decline: t('Esta propuesta quedará cerrada.', 'This proposal will be closed.'),
                  } as Record<string, string>
                )[intent]
              }
            </p>
          )}
          <div className="tr-actions">
            <button className="tr-gold" disabled={busy}>
              {labels[intent]}
            </button>
            <button type="button" onClick={() => set('')}>
              {t('Volver', 'Back')}
            </button>
          </div>
        </form>
      )}
    </article>
  );
}

export function Guest({ q, token, en, signed }: { q: QuoteView; token: string; en: boolean; signed: boolean }) {
  const t = words(en);
  const [busy, set] = useState(false),
    [error, tell] = useState(''),
    [closed, finish] = useState(false);
  const send: Send = async (cmd) => {
    if (busy) return;
    set(true);
    tell('');
    try {
      const result = await post(cmd);
      if (!result.ok) {
        tell(result.message);
        return;
      }
      if (cmd.action === 'decline') finish(true);
      else window.location.reload();
    } catch {
      tell(t('No pudimos comprobar la respuesta. Actualiza antes de intentar otra vez.', 'Check the latest status before retrying.'));
    } finally {
      set(false);
    }
  };
  return (
    <>
      {closed ? (
        <p role="status">{t('Rechazaste esta propuesta.', 'You declined this proposal.')}</p>
      ) : (
        <QuoteCard
          q={q}
          guest={token}
          send={send}
          en={en}
          busy={busy}
          login={signed ? undefined : '/login?next=' + encodeURIComponent('/cotiza/' + token)}
        />
      )}
      {error && <p role="alert">{error}</p>}
    </>
  );
}
