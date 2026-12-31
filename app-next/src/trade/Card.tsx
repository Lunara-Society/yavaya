import { useState } from 'react';
import { Image, Linking, Modal, Pressable, Text, View } from 'react-native';
import { Field, Gold, Note, Quiet, Sure } from '../hub/kit';
import { ink, words, obsidian } from '../hub/material';
import { share, whatsapp } from '../hub/outside';
import { driver } from '../roxi/driver';
import { appointment, available, kinds, money, stamp, states, type Quote } from './tradeFacts';
import type { Send } from './Forms';

export const frame = { ...obsidian, padding: 16, gap: 12, borderRadius: 18 };
export const highlight = { ...words.heading, color: ink.gold };
export const line = { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: 10, alignItems: 'center' as const };
export function Card({
  q,
  busy,
  send,
  edit,
  focus,
  error,
}: {
  q: Quote;
  busy: boolean;
  send: Send;
  edit: () => void;
  focus: boolean;
  error: string;
}) {
  const [action, show] = useState(''),
    [feedback, say] = useState(''),
    [photo, zoom] = useState('');
  const [date, select] = useState(q.delivery),
    [time, at] = useState('09:00'),
    [expanded, toggle] = useState(focus);
  const pending = available(q),
    when = appointment(date, time, q.delivery);
  const tag = money(q.totalMinor, q.currency);
  const link = q.title + ' · ' + tag + '\n' + q.share;
  const act = (action: string) =>
    void send({
      action,
      id: q.id,
      revision: q.revision,
      feedback: action === 'negotiate' ? feedback : undefined,
      when: action === 'schedule' ? when : undefined,
    });
  const confirm = (action: string, label: string, ask: string) => (
    <Sure label={label} ask={ask} yes={label} no="Volver" onYes={() => act(action)} />
  );
  return (
    <View style={[frame, focus && { borderColor: ink.gold }]}>
      <Text style={[words.label, { color: ink.gold }]}>
        {q.expired ? 'Vencida' : states[q.state]} · {q.id.slice(0, 6).toUpperCase()} · v{q.revision}
      </Text>
      <Text style={words.heading}>{q.title}</Text>
      {q.seller ? (
        <Note>Enviada por vos</Note>
      ) : (
        <Pressable accessibilityRole="button" onPress={() => driver.go('/members/' + q.yay)}>
          <Text style={words.body}>
            {q.name} · {q.yay}
          </Text>
          <Text style={words.soft}>
            Reputación {q.score}
            {q.verified ? ' · Identidad verificada' : ''}
          </Text>
        </Pressable>
      )}
      <Text style={highlight}>{tag}</Text>
      <Note>
        Entrega hasta el {q.delivery}
        {pending ? ' · Vence ' + stamp(q.expiresAt) : ''}
      </Note>
      {q.scheduledAt ? <Text style={words.body}>Pedido para el {stamp(q.scheduledAt)}</Text> : null}
      {q.feedback ? <Note>{q.feedback}</Note> : null}
      {q.photos.length ? (
        <View style={line}>
          {q.photos.map((uri, i) => (
            <Pressable
              key={i}
              accessibilityRole="imagebutton"
              accessibilityLabel={'Ampliar foto ' + (i + 1)}
              onPress={() => zoom(uri)}
            >
              <Image source={{ uri }} style={{ width: 70, height: 70, borderRadius: 10 }} />
            </Pressable>
          ))}
        </View>
      ) : null}
      {photo ? (
        <Modal visible onRequestClose={() => zoom('')}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Cerrar foto"
            onPress={() => zoom('')}
            style={{ flex: 1, backgroundColor: '#08090e', paddingVertical: 48 }}
          >
            <Image source={{ uri: photo }} style={{ flex: 1 }} resizeMode="contain" />
            <Text style={[words.body, { textAlign: 'center' }]}>Cerrar</Text>
          </Pressable>
        </Modal>
      ) : null}
      <Quiet label={expanded ? 'Ocultar detalles' : 'Ver detalles y opciones'} onPress={() => toggle(!expanded)} />
      {expanded ? (
        <>
          {q.description ? <Note>{q.description}</Note> : null}
          {q.lines.map((l, i) => (
            <View key={i} style={{ borderTopWidth: 1, borderColor: ink.line, paddingTop: 8 }}>
              <Text style={words.body}>
                {l.name} · {money(l.quantity * l.unitMinor, q.currency)}
              </Text>
              <Text style={words.label}>
                {kinds[l.kind]} · {l.quantity} × {money(l.unitMinor, q.currency)}
              </Text>
            </View>
          ))}
          {q.whatsapp ? (
            <Gold label="Coordinar por WhatsApp" onPress={() => void Linking.openURL(q.whatsapp!).catch(() => show('error'))} />
          ) : null}
          {q.seller && q.share && q.state !== 'confirmed' ? (
            <>
              <Note>Compartilo solo con tu cliente. Quien tenga el enlace podrá responder.</Note>
              <Gold
                label="Enviar por WhatsApp"
                onPress={() =>
                  void whatsapp(link).then((ok) => {
                    if (!ok) show('error');
                  })
                }
              />
              <Quiet label="Compartir enlace" onPress={() => void share(link)} />
            </>
          ) : null}
          {q.seller && q.state === 'delivered' ? <Note>Esperando la confirmación del cliente.</Note> : null}
          {action === 'error' ? <Note tone="warn">No pudimos abrir WhatsApp.</Note> : null}
          {busy ? (
            <Note>Guardando…</Note>
          ) : action === 'negotiate' || action === 'schedule' ? (
            <>
              {action === 'negotiate' ? (
                <Field label="¿Qué querés cambiar?" multiline value={feedback} onChangeText={say} maxLength={350} />
              ) : (
                <>
                  <Field label="Fecha acordada" value={date} onChangeText={select} maxLength={10} placeholder="AAAA-MM-DD" />
                  <Field label="Hora local" value={time} onChangeText={at} placeholder="HH:MM" maxLength={5} />
                  {!when ? <Note tone="warn">Elegí una hora futura dentro del plazo de entrega.</Note> : null}
                </>
              )}
              <Gold
                label={action === 'negotiate' ? 'Enviar cambios' : 'Programar pedido'}
                disabled={action === 'schedule' ? !when : feedback.trim().length < 3}
                onPress={() => act(action)}
              />
              <Quiet label="Volver" onPress={() => show('')} />
            </>
          ) : q.seller ? (
            <>
              {pending && q.state === 'changes' ? <Gold label="Revisar y reenviar" onPress={edit} /> : null}
              {pending ? confirm('withdraw', 'Retirar', 'El cliente ya no podrá aceptar esta propuesta.') : null}
              {q.state === 'accepted' ? <Gold label="Programar pedido" onPress={() => show('schedule')} /> : null}
              {['accepted', 'scheduled'].includes(q.state)
                ? confirm('deliver', 'Marcar entregado', '¿Ya entregaste el pedido? Tu cliente deberá confirmarlo.')
                : null}
            </>
          ) : (
            <>
              {pending && q.state === 'pending' ? (
                <>
                  {confirm(
                    'accept',
                    'Aceptar',
                    '¿Aceptar por ' +
                      tag +
                      '? No se hará ningún cobro.' +
                      (q.requestId ? ' Se cerrarán la solicitud y las demás ofertas.' : ''),
                  )}
                  <Quiet label="Pedir cambios" onPress={() => show('negotiate')} />
                </>
              ) : null}
              {pending ? confirm('decline', 'Rechazar', 'Se cerrará esta propuesta.') : null}
              {q.state === 'delivered'
                ? confirm('confirm', 'Confirmar compra', 'Confirmá solo si recibiste el pedido y pagaste el total acordado.')
                : null}
            </>
          )}
          {error ? <Note tone="warn">{error}</Note> : null}
        </>
      ) : null}
    </View>
  );
}
