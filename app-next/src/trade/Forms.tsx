import { useState } from 'react';
import { Text, View } from 'react-native';
import * as Crypto from 'expo-crypto';
import { Choice, Field, Gold, Heading, Note, Quiet, Sure, Switch } from '../hub/kit';
import { useLocal } from '../local/store';
import type { Quote as Budget } from '../work/documents';
import { requestSeed } from './requestSeed';
import { STUDIO as W } from '../words/studio';
import { PlaceField, useTown } from '../hub/PlaceField';
import { PhotoStrip, type Photo } from '../hub/photos';
import { ink, words } from '../hub/material';
import {
  categories,
  codes,
  day,
  kinds,
  money,
  options,
  priceOf,
  sumLines,
  validDay,
  type Draft,
  type Wanted,
  type Quote,
} from './tradeFacts';

export type Send = (command: Record<string, unknown>, photos?: Photo[]) => Promise<void>;
type Props = { busy: boolean; send: Send; cancel: () => void; error: string };
const validity = [
  { value: '1', label: '24 h' },
  { value: '3', label: '3 días' },
  { value: '7', label: '7 días' },
  { value: '14', label: '14 días' },
  { value: '30', label: '30 días' },
];

export function Publish({ busy, send, cancel, seed, error }: Props & { seed: string }) {
  const [id] = useState(() => Crypto.randomUUID());
  const [draft] = useState(()=>requestSeed(seed,seed ? require('../market/places.json') : []));
  const [remembered, remember] = useTown();
  // A written location is always the member's choice to confirm. Never
  // attach the previous town to someone else's request.
  const [town, selectTown] = useState(draft.place || /\ben\s/i.test(seed) || (draft.currency==='NIO' && remembered?.currency!=='NIO') ? null : remembered);
  const [title, name] = useState(draft.title), [details, detail] = useState(draft.details);
  const [budget, price] = useState(draft.budget), [usd, dollars] = useState(draft.currency==='USD');
  const [days, setDays] = useState('7'), [category, choose] = useState(draft.category);
  const currency = usd ? 'USD' : town?.currency || 'NIO';
  const pick = (next:typeof town) => {
    if (budget && !usd && currency!==(next?.currency??'NIO')) price('');
    selectTown(next);
    if (next) remember(next);
  };
  const bad = !!budget && !priceOf(budget);
  return (
    <>
      <Heading>¿Qué necesitás?</Heading>
      <Note>Se verá tu solicitud y tu localidad. Tu nombre y tu número quedan privados.</Note>
      <Field label="Busco" placeholder="Una refrigeradora de dos puertas" value={title} onChangeText={name} maxLength={84} />
      <Choice label="Categoría" options={options(categories)} value={category} onChange={choose} />
      {!!draft.place && !town && <Note>{W.chooseTown(draft.place)}</Note>}
      <PlaceField label="Ciudad o pueblo" town={town} initialText={draft.place} onChange={pick} />
      <Field
        label="Detalles"
        value={details}
        onChangeText={detail}
        placeholder="Medidas, estado o entrega. Omití datos de contacto."
        multiline
        maxLength={380}
      />
      <Choice
        label="Moneda"
        options={codes([town?.currency || 'NIO', 'USD'])}
        value={currency}
        onChange={(v) => { if (v!==currency) price(''); dollars(v === 'USD'); }}
      />
      <Field
        label="Presupuesto opcional"
        keyboardType="decimal-pad"
        value={budget}
        onChangeText={price}
        error={bad ? 'Ingresá un monto válido' : undefined}
        maxLength={15}
      />
      <Choice label="Recibir ofertas por" options={validity} value={days} onChange={setDays} />
      {error ? <Note tone="warn">{error}</Note> : null}
      <Gold
        label="Publicar solicitud gratis"
        busy={busy}
        disabled={!town || !category || bad || title.trim().length < 4}
        onPress={() =>
          void send({
            action: 'publish',
            id,
            title,
            details,
            locationId: town?.id,
            category,
            currency,
            budget,
            days: Number(days),
          })
        }
      />
      <Quiet label="Cancelar" disabled={busy} onPress={cancel} />
    </>
  );
}
const blank = (): Draft => ({ name: '', kind: 'product', quantity: '1', price: '' });
export function Compose({ busy, send, cancel, request, quote, error }: Props & { request?: Wanted; quote?: Quote }) {
  const [budgets] = useLocal<Budget[]>('presupuestos', []);
  const last = budgets[0];
  const [town] = useTown();
  const [id] = useState(() => quote?.id || Crypto.randomUUID());
  const [title, name] = useState(quote?.title || request?.title || ''),
    [description, detail] = useState(quote?.description || '');
  const [currency, change] = useState(quote?.currency || request?.currency || 'NIO'),
    [days, setDays] = useState('7');
  const [delivery, date] = useState(quote?.delivery || day(3));
  const [items, rows] = useState<Draft[]>(
    () =>
      quote?.lines.map((l) => ({
        kind: l.kind,
        name: l.name,
        price: (l.unitMinor / 100).toFixed(2),
        quantity: String(l.quantity),
      })) || [blank()],
  );
  const [photos, attach] = useState<Photo[]>([]),
    [removePhotos, remove] = useState(false);
  const total = sumLines(items),
    linked = !!(request || quote?.requestId);
  const changeRow = (i: number, patch: Partial<Draft>) => rows((all) => all.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  function submit() {
    void send(
      {
        action: 'quote',
        id,
        title,
        description,
        requestId: request?.id || quote?.requestId || undefined,
        revision: quote?.revision,
        currency,
        delivery,
        days: Number(days),
        removePhotos,
        lines: items.map((l) => ({ ...l, quantity: Number(l.quantity) })),
      },
      photos,
    );
  }
  const bad = !validDay(delivery) || delivery < day() || delivery > day(366);
  return (
    <>
      <Heading>{quote ? 'Revisar cotización' : linked ? 'Enviar oferta' : 'Nueva cotización'}</Heading>
      <Note>
        {linked
          ? 'Solo la persona que hizo la solicitud verá tu oferta.'
          : 'Recibirás un enlace privado para compartir con tu cliente.'}
      </Note>
      {!quote &&
      !request &&
      last &&
      last.items.length > 0 &&
      last.items.length <= 20 &&
      items.length === 1 &&
      !items[0]?.name &&
      !items[0]?.price &&
      !title ? (
        <Sure
          label="Usar mi último presupuesto PDF"
          ask="Se copiarán el trabajo y los importes sin datos del cliente. Revisá moneda, conceptos y fecha antes de compartir."
          no="Cancelar"
          yes="Usar conceptos"
          onYes={() => {
            name(last.job.slice(0, 84));
            date(day(last.days));
            change(town?.currency || 'USD');
            rows(last.items.map((item) => ({ name: item.what, price: item.amount.toFixed(2), kind: 'material', quantity: '1' })));
          }}
        />
      ) : null}
      {quote?.feedback ? <Note>{quote.feedback}</Note> : null}
      <Field label="Título" value={title} onChangeText={name} maxLength={84} placeholder="Reparación de techo" />
      {linked ? (
        <Note>{currency}</Note>
      ) : (
        <Choice
          options={codes(['NIO', 'USD', 'CRC', 'HNL', 'GTQ', 'PAB', 'BZD', 'MXN'])}
          value={currency}
          onChange={change}
          label="Moneda"
        />
      )}
      {items.map((item, i) => (
        <View key={i} style={{ gap: 10, borderTopWidth: 1, borderColor: ink.line, paddingTop: 12 }}>
          <Choice
            label={'Concepto ' + (i + 1)}
            options={options(kinds)}
            value={item.kind}
            onChange={(kind) => changeRow(i, { kind: kind as Draft['kind'] })}
          />
          <Field label="Descripción" value={item.name} maxLength={85} onChangeText={(v) => changeRow(i, { name: v })} />
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <View style={{ flex: 1 }}>
              <Field
                label="Cantidad"
                value={item.quantity}
                maxLength={4}
                keyboardType="number-pad"
                onChangeText={(v) => changeRow(i, { quantity: v })}
              />
            </View>
            <View style={{ flex: 1.6 }}>
              <Field
                label={'Precio · ' + currency}
                value={item.price}
                maxLength={16}
                keyboardType="decimal-pad"
                onChangeText={(v) => changeRow(i, { price: v })}
              />
            </View>
          </View>
          {items.length > 1 ? <Quiet label="Quitar concepto" onPress={() => rows(items.filter((_, j) => i !== j))} /> : null}
        </View>
      ))}
      {items.length < 20 ? <Quiet label="+ Agregar concepto" onPress={() => rows([...items, blank()])} /> : null}
      <Text style={words.heading}>Total · {money(total, currency)}</Text>
      {!total && items.every((l) => l.price) ? <Note tone="warn">Revisá las cantidades y los precios.</Note> : null}
      <Field
        label="Incluye"
        value={description}
        onChangeText={detail}
        multiline
        placeholder="Condiciones y alcance del trabajo"
        maxLength={650}
      />
      <Field
        label="Entregar a más tardar"
        value={delivery}
        onChangeText={date}
        placeholder="AAAA-MM-DD"
        maxLength={10}
        error={bad ? 'Usá AAAA-MM-DD desde hoy hasta un año.' : undefined}
      />
      <Choice label="Validez máxima" options={validity} value={days} onChange={setDays} />
      <Note>Vence antes si llega la fecha de entrega o se cierra la solicitud.</Note>
      {quote?.photos.length && !photos.length ? (
        <Switch label="Quitar fotos anteriores" value={removePhotos} onChange={remove} />
      ) : null}
      <PhotoStrip
        photos={photos}
        most={3}
        onChange={attach}
        hint={quote?.photos.length ? 'Las fotos nuevas reemplazan a las anteriores.' : 'Hasta 3 fotos para el cliente.'}
      />
      {error ? <Note tone="warn">{error}</Note> : null}
      <Gold
        label={linked ? 'Enviar oferta privada' : quote ? 'Generar nuevo enlace' : 'Crear enlace privado'}
        busy={busy}
        disabled={bad || !total || title.trim().length < 3 || items.some((l) => l.name.trim().length < 2)}
        onPress={submit}
      />
      <Quiet label="Cancelar" disabled={busy} onPress={cancel} />
    </>
  );
}
