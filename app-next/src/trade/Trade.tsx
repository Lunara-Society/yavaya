import { useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { Choice, Field, Gold, Heading, Note, Quiet, Room, Sure, Waiting } from '../hub/kit';
import { PlaceField, type Town } from '../hub/PlaceField';
import { words } from '../hub/material';
import type { ToolProps } from '../hub/registry';
import { SignedIn } from '../hub/SignIn';
import { ask, sendForm, useServer } from '../hub/server';
import { Card, frame, highlight, line } from './Card';
import { Publish, Compose, type Send } from './Forms';
import { Results } from './Results';
import { categories, forRequest, money, options, order, stamp, type Board, type Edit, type Quote } from './tradeFacts';

type Tab = 'board' | 'quotes' | 'results';
const tabs = [
  { value: 'board', label: 'Lo Busco' },
  { value: 'quotes', label: 'Cotizaciones' },
  { value: 'results', label: 'Resultados' },
] as const;
export function Trade(props: ToolProps) {
  const { district, with: start, onBack } = props;
  const seed = start?.startsWith('new:') ? start.slice(4, 164) : '';
  const [tab, select] = useState<Tab>(
    start === 'results'
      ? 'results'
      : start?.startsWith('quotes:')
        ? 'quotes'
        : start || district === 'mercado'
          ? 'board'
          : 'quotes',
  );
  const [edit, setForm] = useState<Edit | null>(start?.startsWith('new:') ? { kind: 'request' } : null);
  const [initial, preset] = useState(''),
    [position, scroll] = useState(0);
  const [busy, lock] = useState(false);
  const [focus, mark] = useState(start?.startsWith('quotes:') ? start.slice(7) : '');
  function go(where: Tab, category = '') {
    select(where);
    preset(category);
    setForm(null);
    mark('');
    scroll((n) => n + 1);
  }
  return (
    <Room
      title={tab === 'results' ? 'Mi negocio' : tab === 'quotes' ? 'Cotizaciones' : 'Lo Busco'}
      line={
        tab === 'board'
          ? 'Pedí ofertas o respondé a quienes buscan algo cerca de vos.'
          : tab === 'quotes'
            ? 'De la propuesta a la entrega.'
            : 'Mirá qué se vende y qué piden tus clientes.'
      }
      page={tab + position + (edit?.kind || '')}
      onBack={() => {
        if (!busy) {
          if (edit) setForm(null);
          else onBack();
        }
      }}
    >
      <SignedIn>
        {!edit ? (
          <Choice
            options={tabs}
            value={tab}
            onChange={(v) => {
              if (!busy) go(v);
            }}
          />
        ) : null}
        {tab === 'results' ? (
          <Results find={(c) => go('board', c)} />
        ) : (
          <Desk {...{ tab, edit, busy, seed, focus, lock, mark, select, setForm, initial }} top={() => scroll((n) => n + 1)} />
        )}
      </SignedIn>
    </Room>
  );
}
type DeskProps = {
  tab: Tab;
  edit: Edit | null;
  busy: boolean;
  seed: string;
  focus: string;
  lock: (v: boolean) => void;
  mark: (id: string) => void;
  select: (t: Tab) => void;
  setForm: (v: Edit | null) => void;
  initial: string;
  top: () => void;
};
function Desk({ tab, edit, busy, seed, focus, lock, mark, select, setForm, initial, top }: DeskProps) {
  const board = tab === 'board';
  const [mine, personal] = useState('all'),
    [inbox, sort] = useState('all');
  const [q, search] = useState(''),
    [town, pick] = useState<Town | null>(null),
    [category, choose] = useState(initial),
    [filter, filters] = useState(false);
  const [query, apply] = useState('category=' + encodeURIComponent(initial)),
    [offset, page] = useState(0);
  const [notice, say] = useState(''),
    [error, warn] = useState(''),
    [target, setTarget] = useState('');
  const saving = useRef(false);
  const { data, message, loading, reload } = useServer<Board>(
    '/trade?' + query + '&offset=' + offset + '&focus=' + encodeURIComponent(focus),
  );
  function form(value: Edit | null) {
    setForm(value);
    warn('');
    say('');
    setTarget('');
  }
  const send: Send = async (cmd, photos) => {
    if (saving.current) return;
    saving.current = true;
    lock(true);
    warn('');
    say('');
    setTarget(String(cmd.id));
    try {
      const reply = photos?.length
        ? await sendForm('/api/mobile/v1/trade', { command: JSON.stringify(cmd) }, photos)
        : await ask('/trade', cmd);
      if (!reply.ok) {
        warn(reply.message);
        return;
      }
      form(null);
      if (cmd.action === 'connect') {
        say('WhatsApp guardado. Ya podés enviar cotizaciones.');
      } else if (cmd.action === 'publish') {
        personal('mine');
        say('Tu solicitud se publicó. Te avisaremos cuando recibás una oferta.');
      } else if (cmd.action === 'close') {
        say('Solicitud cerrada.');
      } else {
        select('quotes');
        sort('all');
        mark(String(cmd.id));
        say(
          cmd.action === 'quote'
            ? cmd.requestId
              ? 'Oferta enviada.'
              : 'Enlace listo para compartir.'
            : 'Se actualizó la cotización.',
        );
      }
      reload();
      top();
    } catch {
      warn('Revisá la conexión y actualizá antes de intentarlo otra vez.');
    } finally {
      saving.current = false;
      lock(false);
    }
  };
  const props = { send, busy, cancel: () => form(null), error };
  const card = (q: Quote) => (
    <Card
      key={q.id + q.state + q.revision + String(focus === q.id)}
      q={q}
      busy={busy}
      send={send}
      focus={focus === q.id}
      error={target === q.id ? error : ''}
      edit={() => form({ kind: 'compose', quote: q })}
    />
  );
  const [number, setNumber] = useState('+505');
  const [setup, connect] = useState(false);
  const phone = (
    <View style={frame}>
      <Note>Guardá tu WhatsApp para enviar cotizaciones. Tu cliente podrá verlo al aceptar.</Note>
      {setup ? (
        <>
          <Field
            label="WhatsApp con código de país"
            keyboardType="phone-pad"
            value={number}
            onChangeText={setNumber}
            maxLength={24}
          />
          <Note>También se usará como contacto en tus anuncios de Mercadito.</Note>
          <Gold
            label="Guardar mi WhatsApp"
            busy={busy}
            disabled={number.trim().length < 9}
            onPress={() => void send({ action: 'connect', phone: number.trim() })}
          />
          <Quiet label="Cancelar" onPress={() => connect(false)} />
        </>
      ) : (
        <Quiet label="Configurar mi WhatsApp" onPress={() => connect(true)} />
      )}
    </View>
  );
  if (edit?.kind === 'request') return <Publish {...props} seed={seed} />;
  if (edit?.kind === 'compose') return <Compose {...props} request={edit.request} quote={edit.quote} />;
  const requests = data?.requests.filter((r) => r.own === (mine === 'mine')) || [];
  const offers =
    data?.offers.filter((q) => inbox === 'all' || (inbox === 'orders' ? order(q) : q.seller === (inbox === 'sent'))) || [];
  return (
    <>
      {board ? (
        <Gold label="Pedir ofertas" onPress={() => form({ kind: 'request' })} />
      ) : data?.hasPhone ? (
        <Gold label="Nueva cotización" onPress={() => form({ kind: 'compose' })} />
      ) : data ? (
        phone
      ) : null}
      <Quiet
        label="Actualizar"
        disabled={loading || busy}
        onPress={() => {
          warn('');
          say('');
          reload();
        }}
      />
      {notice ? <Note>{notice}</Note> : null}
      {message || error ? <Note tone="warn">{message || error}</Note> : null}
      {loading ? <Waiting /> : null}
      {data && board ? (
        <>
          <Choice options={options({ all: 'Para cotizar', mine: 'Mis solicitudes' })} value={mine} onChange={personal} />
          {mine === 'all' ? (
            <>
              {!data.hasPhone ? phone : null}
              <Quiet label={filter ? 'Ocultar filtros' : 'Buscar y filtrar'} onPress={() => filters(!filter)} />
              {filter ? (
                <View style={frame}>
                  <Field label="Palabras clave" value={q} onChangeText={search} maxLength={64} />
                  <PlaceField label="Localidad" town={town} onChange={pick} />
                  <Choice
                    label="Categoría"
                    value={category}
                    options={options({ '': 'Todas', ...categories })}
                    onChange={choose}
                  />
                  <Gold
                    label="Ver resultados"
                    onPress={() => {
                      page(0);
                      apply(
                        'category=' + encodeURIComponent(category) + '&town=' + (town?.id || '') + '&q=' + encodeURIComponent(q),
                      );
                      filters(false);
                    }}
                  />
                </View>
              ) : null}
              {query && query !== 'category=' ? (
                <Quiet
                  label="Quitar filtros"
                  onPress={() => {
                    search('');
                    choose('');
                    pick(null);
                    apply('');
                    page(0);
                  }}
                />
              ) : null}
            </>
          ) : null}
          {!loading && !requests.length ? (
            <Note>
              {mine === 'mine'
                ? 'Todavía no pediste ofertas.'
                : 'Todavía no hay solicitudes en esta vista. Podés pedir lo que buscás con tu presupuesto y localidad.'}
            </Note>
          ) : null}
          {requests.map((r) => {
            const group = forRequest(data.offers, r);
            return (
              <View key={r.id} style={{ gap: 10 }}>
                <View style={frame}>
                  <Text style={words.label}>
                    {r.town} · {categories[r.category]} · {r.open ? 'Vence ' + stamp(r.expiresAt) : 'Cerrada'}
                  </Text>
                  <Text style={words.heading}>{r.title}</Text>
                  {r.details ? <Text style={words.body}>{r.details}</Text> : null}
                  <Text style={highlight}>{r.budgetMinor ? money(r.budgetMinor, r.currency) : 'A convenir · ' + r.currency}</Text>
                  {r.own && r.open ? (
                    <Sure
                      label="Cerrar solicitud"
                      ask="Se cerrarán las ofertas pendientes. ¿Continuar?"
                      yes="Cerrar solicitud"
                      no="Volver"
                      onYes={() => void send({ action: 'close', id: r.id })}
                    />
                  ) : null}
                  {!r.own && data.hasPhone && !group.length ? (
                    <Gold label="Hacer oferta" onPress={() => form({ kind: 'compose', request: r })} />
                  ) : null}
                  {r.own && group.length > 1 ? (
                    <>
                      <Heading>Comparar ofertas</Heading>
                      {group.map((q) => (
                        <Text style={words.body} key={q.id}>
                          {q.name} · {money(q.totalMinor, q.currency)} · {q.delivery} · ★ {q.score}
                        </Text>
                      ))}
                    </>
                  ) : null}
                </View>
                {group.map(card)}
              </View>
            );
          })}
          {mine === 'all' ? (
            <View style={line}>
              {offset > 0 ? (
                <Quiet
                  label="Anterior"
                  onPress={() => {
                    page(offset - 40);
                    top();
                  }}
                />
              ) : null}
              {data.more ? (
                <Quiet
                  label="Siguiente"
                  onPress={() => {
                    page(offset + 40);
                    top();
                  }}
                />
              ) : null}
            </View>
          ) : null}
        </>
      ) : data ? (
        <>
          <Choice
            options={options({ all: 'Todas', sent: 'Enviadas', received: 'Recibidas', orders: 'Pedidos' })}
            value={inbox}
            onChange={sort}
          />
          {!offers.length && !loading ? (
            <Note>Sin cotizaciones en esta vista. Compartí una propuesta o respondé a una solicitud de Lo Busco.</Note>
          ) : null}
          {offers.map(card)}
        </>
      ) : null}
    </>
  );
}
