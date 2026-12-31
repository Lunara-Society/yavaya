import { useState } from 'react';
import { Text, View } from 'react-native';
import { Choice, Heading, Note, Quiet, Waiting } from '../hub/kit';
import { words } from '../hub/material';
import { useServer } from '../hub/server';
import { frame, line, highlight } from './Card';
import { categories, money, type Report } from './tradeFacts';

export function Results({ find }: { find: (category: string) => void }) {
  const [days, period] = useState('30');
  const { data: r, loading, message, reload } = useServer<Report>('/trade?view=results&days=' + days);
  const metrics = r
    ? [
        ['Visitas al perfil', r.profile],
        ['Vistas de anuncios', r.views],
        ['Toques en WhatsApp', r.whatsapp],
        ['Cotizaciones aceptadas', r.accepted],
        ['Ventas confirmadas', r.sales],
        ['Clientes que repitieron', r.repeat],
      ]
    : [];
  return (
    <>
      <Choice options={['7', '30', '90'].map((value) => ({ value, label: value + ' días' }))} value={days} onChange={period} />
      <Quiet label="Actualizar" disabled={loading} onPress={reload} />
      {message ? <Note tone="warn">{message}</Note> : null}
      {loading ? <Waiting /> : null}
      {r && r.days === Number(days) && !message ? (
        <>
          <View style={frame}>
            <Text style={words.label}>Ventas confirmadas · {days} días</Text>
            {r.revenue.length ? (
              r.revenue.map((s) => (
                <Text key={s.currency} style={words.title}>
                  {money(s.minor, s.currency)}
                </Text>
              ))
            ) : (
              <Text style={words.heading}>Sin ventas confirmadas todavía</Text>
            )}
            <Note>
              {r.quotes} compras confirmadas por clientes · {r.orders} pedidos entregados por YavayaGo, sin envío.
            </Note>
            <Note>Los montos se muestran por moneda. Los tratos sin monto quedan aparte ({r.meetings}).</Note>
          </View>
          <View style={line}>
            {metrics.map(([label, n]) => (
              <View key={label} style={[frame, { flexBasis: '46%', flexGrow: 1 }]}>
                <Text style={highlight}>{n}</Text>
                <Text style={words.label}>{label}</Text>
              </View>
            ))}
          </View>
          <Note>
            Cada visita o toque cuenta una vez por persona, anuncio y día. Un toque indica interés. Los clientes que repitieron
            compraron al menos dos veces en el período.
          </Note>
          {r.products.length ? (
            <View style={frame}>
              <Heading>Anuncios con más interés</Heading>
              {r.products.map((p, i) => (
                <View key={i}>
                  <Text style={words.body}>{p.title}</Text>
                  <Note>
                    {p.views} vistas · {p.clicks} toques en WhatsApp
                  </Note>
                </View>
              ))}
            </View>
          ) : null}
          {r.top.length ? (
            <View style={frame}>
              <Heading>Lo más vendido</Heading>
              {r.top.map((p) => (
                <Text style={words.body} key={p.name}>
                  {p.quantity} × {p.name}
                </Text>
              ))}
            </View>
          ) : null}
          <View style={frame}>
            <Heading>{r.town ? 'Lo que buscan en ' + r.town : 'Lo que buscan en Yavaya'}</Heading>
            {r.demand.length ? (
              r.demand.map((d) => (
                <View key={d.category}>
                  <Text style={words.body}>
                    {categories[d.category] || d.category} · {d.current} solicitudes
                  </Text>
                  {d.previous != null ? <Note>Período anterior · {d.previous}</Note> : null}
                  <Quiet label="Ver solicitudes" onPress={() => find(d.category)} />
                </View>
              ))
            ) : (
              <Note>Mostramos tendencias cuando al menos tres personas distintas solicitan algo de una categoría.</Note>
            )}
          </View>
        </>
      ) : null}
    </>
  );
}
