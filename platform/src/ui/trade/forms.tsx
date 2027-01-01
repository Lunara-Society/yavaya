'use client';
import { useState, type FormEvent } from 'react';
import { PlacePicker, type PlacePickerLabels } from '@/ui/components/place-picker';
import { quoteMinor } from '@/shared/trade-amount';
import { type Translate, type Send, type Wanted, type QuoteView, format, today, lineKinds } from './core';
type Base = { send: Send; cancel: () => void; t: Translate; busy: boolean };
const currencyOptions = ['NIO', 'USD', 'CRC', 'GTQ', 'HNL', 'PAB', 'BZD', 'MXN'];
function Time({ t }: { t: Translate }) {
  return (
    <label>
      {t('Vigencia', 'Valid for')}
      <select name="days" defaultValue="7">
        {[1, 3, 7, 14, 30].map((n) => (
          <option key={n} value={n}>
            {n} {n === 1 ? t('día', 'day') : t('días', 'days')}
          </option>
        ))}
      </select>
    </label>
  );
}
export function Publish({
  send,
  cancel,
  t,
  busy,
  labels,
  categories,
  initial,
  seed,
}: Base & { labels: PlacePickerLabels; categories: Record<string, string>; initial?: string | null; seed?: string }) {
  const [local, setLocal] = useState('NIO');
  const [id] = useState(() => crypto.randomUUID());
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    void send({ action: 'publish', id, ...Object.fromEntries(f), days: Number(f.get('days')) });
  }
  return (
    <form className="tr-card tr-stack" onSubmit={submit}>
      <h2>{t('¿Qué necesitas?', 'What do you need?')}</h2>
      <p>
        {t(
          'Los vendedores verán tu solicitud y localidad. Tu nombre y tu teléfono siguen privados.',
          'Sellers see the request and town. Your name and phone stay private.',
        )}
      </p>
      <label>
        {t('Busco', 'Looking for')}
        <input
          name="title"
          required
          minLength={4}
          maxLength={84}
          defaultValue={seed?.slice(0, 84)}
          placeholder={t('Una refrigeradora de dos puertas', 'A double door refrigerator')}
        />
      </label>
      <div className="tr-pair">
        <label>
          {t('Categoría', 'Category')}
          <select name="category" required defaultValue="">
            <option value="" disabled>
              {t('Elegí una', 'Select one')}
            </option>
            {Object.entries(categories).map(([v, n]) => (
              <option value={v} key={v}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <div className="tr-place">
          {t('Ciudad o pueblo', 'Town')}
          <PlacePicker
            name="locationId"
            required
            labels={labels}
            initial={initial}
            onLoad={(p) => setLocal(p?.currencyCode || 'NIO')}
            onChange={(p) => setLocal(p?.currencyCode || 'NIO')}
          />
        </div>
      </div>
      <label>
        {t('Detalles', 'Details')}
        <textarea
          name="details"
          maxLength={380}
          rows={3}
          placeholder={t(
            'Estado, medidas, entrega. No pongas tu dirección exacta.',
            'Condition, size, delivery. Leave out your address.',
          )}
        />
      </label>
      <div className="tr-pair">
        <label>
          {t('Presupuesto opcional', 'Optional budget')}
          <div className="tr-money">
            <select name="currency" aria-label={t('Moneda', 'Currency')} key={local}>
              {[...new Set([local, 'USD'])].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
            <input name="budget" inputMode="decimal" placeholder="5,000" maxLength={14} />
          </div>
        </label>
        <Time t={t} />
      </div>
      <div className="tr-actions">
        <button className="tr-gold" disabled={busy}>
          {t('Publicar solicitud gratis', 'Post request for free')}
        </button>
        <button type="button" onClick={cancel}>
          {t('Cancelar', 'Cancel')}
        </button>
      </div>
    </form>
  );
}
type Row = { id: string; kind: keyof ReturnType<typeof lineKinds>; name: string; quantity: string; price: string };
const blank = (): Row => ({ id: crypto.randomUUID(), kind: 'product', name: '', quantity: '1', price: '' });
export function Composer({ send, cancel, t, busy, request, quote }: Base & { request?: Wanted; quote?: QuoteView }) {
  const [id] = useState(() => quote?.id || crypto.randomUUID());
  const [currency, change] = useState<string>(request?.currency || quote?.currency || 'NIO');
  const [rows, set] = useState<Row[]>(
    () =>
      quote?.lines.map((l) => ({
        id: crypto.randomUUID(),
        kind: l.kind,
        name: l.name,
        price: String(l.unitMinor / 100),
        quantity: String(l.quantity),
      })) || [blank()],
  );
  const [err, warn] = useState('');
  const update = (i: number, patch: Partial<Row>) => set(rows.map((r, k) => (k === i ? { ...r, ...patch } : r)));
  const complete = rows.every(
    (r) =>
      quoteMinor(r.price) > 0 && Number.isInteger(Number(r.quantity)) && Number(r.quantity) > 0 && Number(r.quantity) <= 9999,
  );
  const sum = rows.reduce((n, r) => n + quoteMinor(r.price) * Number(r.quantity), 0);
  const total = complete && sum <= 99_999_999_999 ? sum : 0;
  const kinds = lineKinds(t);
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    if (!total) return warn(t('Revisa los precios y las cantidades.', 'Check the prices and quantities.'));
    const files = f.getAll('photos').filter((v): v is File => typeof v !== 'string' && v.size > 0);
    if (files.length > 3 || files.some((v) => v.size > 8 * 1024 * 1024))
      return warn(t('Elige hasta tres fotos de 8 MB cada una.', 'Choose up to three photos, 8 MB each.'));
    warn('');
    void send(
      {
        action: 'quote',
        id,
        requestId: request?.id || quote?.requestId || undefined,
        revision: quote?.revision,
        title: f.get('title'),
        description: f.get('description'),
        days: Number(f.get('days')),
        currency,
        delivery: f.get('delivery'),
        lines: rows.map((r) => ({ ...r, quantity: Number(r.quantity) })),
        removePhotos: f.has('remove'),
      },
      files,
    );
  }
  return (
    <form className="tr-card tr-stack" onSubmit={submit}>
      <h2>
        {quote
          ? t('Revisa tu propuesta', 'Revise your quote')
          : request
            ? t('Hacer una oferta', 'Make an offer')
            : t('Nueva cotización', 'New quotation')}
      </h2>
      {quote?.feedback && <blockquote>{quote.feedback}</blockquote>}
      <label>
        {t('Título', 'Title')}
        <input
          name="title"
          defaultValue={quote?.title || request?.title}
          minLength={3}
          maxLength={84}
          required
          placeholder={t('Instalación de puerta', 'Door installation')}
        />
      </label>
      <label>
        {t('Qué incluye', 'Included')}
        <textarea
          name="description"
          defaultValue={quote?.description}
          maxLength={650}
          rows={2}
          placeholder={t(
            'Describe las condiciones y lo que incluye. Sin datos de contacto.',
            'Describe scope and terms. Leave out contact details.',
          )}
        />
      </label>
      <div className="tr-between">
        <strong>{t('Desglose', 'Line items')}</strong>
        <select
          aria-label={t('Moneda', 'Currency')}
          style={{ width: 'auto' }}
          value={currency}
          disabled={!!(request || quote?.requestId)}
          onChange={(e) => change(e.target.value)}
        >
          {currencyOptions.map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      </div>
      {rows.map((r, i) => (
        <div key={r.id} className="tr-line">
          <select
            value={r.kind}
            aria-label={t('Tipo', 'Type')}
            onChange={(e) => update(i, { kind: e.target.value as Row['kind'] })}
          >
            {Object.entries(kinds).map(([v, n]) => (
              <option key={v} value={v}>
                {n}
              </option>
            ))}
          </select>
          <input
            value={r.name}
            required
            minLength={2}
            maxLength={85}
            aria-label={t('Concepto', 'Item')}
            placeholder={t('Concepto', 'Item')}
            onChange={(e) => update(i, { name: e.target.value })}
          />
          <label>
            {t('Cant.', 'Qty.')}
            <input
              value={r.quantity}
              required
              type="number"
              min="1"
              max="9999"
              onChange={(e) => update(i, { quantity: e.target.value })}
            />
          </label>
          <label>
            {t('Precio unitario', 'Unit price')}
            <input
              value={r.price}
              required
              maxLength={14}
              inputMode="decimal"
              placeholder="0.00"
              onChange={(e) => update(i, { price: e.target.value })}
            />
          </label>
          {rows.length > 1 && (
            <button
              type="button"
              className="tr-remove"
              aria-label={t('Quitar línea', 'Remove line')}
              onClick={() => set(rows.filter((_, k) => k !== i))}
            >
              ×
            </button>
          )}
        </div>
      ))}
      <div className="tr-between">
        {rows.length < 20 && (
          <button type="button" onClick={() => set([...rows, blank()])}>
            {t('+ Agregar línea', '+ Add item')}
          </button>
        )}
        <strong className="tr-price">{format(total, currency)}</strong>
      </div>
      <div className="tr-pair">
        <label>
          {t('Entrega a más tardar', 'Deliver by')}
          <input type="date" required name="delivery" min={today()} defaultValue={quote?.delivery} />
        </label>
        <Time t={t} />
      </div>
      <p>
        {t(
          'El plazo termina antes si vence la solicitud o llega la fecha de entrega.',
          'Validity ends earlier if the request expires or the delivery date passes.',
        )}
      </p>
      <label>
        {t('Fotos opcionales · hasta 3', 'Optional photos · up to 3')}
        <input name="photos" multiple type="file" accept="image/jpeg,image/webp,image/png" />
      </label>
      {!!quote?.photos.length && (
        <label>
          <input type="checkbox" name="remove" />{' '}
          {t('Quitar las fotos anteriores. Subir nuevas las reemplaza.', 'Remove previous photos. New uploads replace them.')}
        </label>
      )}
      <p>
        {request || quote?.requestId
          ? t('Solo quien pidió la oferta podrá responder.', 'Only the requester can respond.')
          : t(
              'Quien reciba el enlace podrá responder sin instalar la app. Compártelo solo con tu cliente.',
              'Anyone with the link can reply without installing the app. Share it only with your customer.',
            )}
      </p>
      {err && <p role="alert">{err}</p>}
      <div className="tr-actions">
        <button className="tr-gold" disabled={busy}>
          {quote
            ? t('Guardar revisión', 'Save revision')
            : request
              ? t('Enviar oferta', 'Send offer')
              : t('Crear enlace', 'Create link')}
        </button>
        <button type="button" onClick={cancel}>
          {t('Cancelar', 'Cancel')}
        </button>
      </div>
    </form>
  );
}
