import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Screen } from './Screen';
import { Field, Row } from '../design/controls';
import { T } from '../design/Text';
import { space } from '../design/tokens';
import { DISTRICTS } from '../districts/registry';
import { HoloPanel } from '../render/HoloPanel';
import { useNav } from '../navigation/Navigator';
import { searchPlaces, type Place } from '../business/public';
import { apiRequest } from '../business/api';
import { SERVER_URL } from '../core/env';
import { fromRoxi, type Listing, type RoxiCard } from '../listing/schema';
import { ListingStage } from '../listing/ListingStage';
import { usePalette } from '../design/palette';
import { useAuth } from '../business/auth';
import { plan, type Plan } from '../roxi/core/router';
import { recentSearches, rememberSearch } from '../roxi/core/memory';
import { civilizationById } from '../civilizations/registry';
import { emitCiv } from '../civilizations/events';

/** The districts Buscar looks through for real listings (the same search Roxi uses, one district per request). */
const LISTING_SCOPES = ['mercadito', 'work', 'services', 'yavayago', 'animals'] as const;
/** How many listings Buscar shows at most. */
const LISTINGS_MAX = 8;
const LISTING_WAIT_MS = 400;
const MIN_QUERY = 2;
const HTTP_SIGNED_OUT = 401;

type Found = { state: 'idle' | 'busy' | 'signed-out' | 'done'; listings: Listing[] };

/**
 * Real listings matching the words; nothing is shown that the server did not return. Roxi Core
 * (roxi/core/router.ts) narrows the search to the civilization the words point at, when they do.
 */
async function findListings(q: string, scopes: readonly string[]): Promise<Found> {
  const answers = await Promise.all(scopes.map((scope) => apiRequest(`/api/roxi/search?scope=${scope}&q=${encodeURIComponent(q)}`).catch(() => null)));
  if (answers.some((a) => a?.status === HTTP_SIGNED_OUT)) return { state: 'signed-out', listings: [] };
  const listings = answers.flatMap((a, k) => {
    if (!a?.ok) return [];
    const body = a.body as { items?: RoxiCard[]; scope?: string };
    return (body.items ?? []).map((card) => fromRoxi({ ...card, scope: body.scope ?? scopes[k] }, SERVER_URL));
  });
  return { state: 'done', listings: listings.slice(0, LISTINGS_MAX) };
}

const COUNTRY_ISO: Record<string, string> = { 'na.mx': 'MEX', 'ca.gt': 'GTM', 'ca.bz': 'BLZ', 'ca.sv': 'SLV', 'ca.hn': 'HND', 'ca.ni': 'NIC', 'ca.cr': 'CRI', 'ca.pa': 'PAN' };

/** Native search: real listings (owner's review: Buscar should find things, not only districts), districts by name, and real places. */
export function Search({ q: initial }: { q?: string }) {
  const nav = useNav();
  const palette = usePalette();
  const [q, setQ] = useState(initial ?? '');
  const [places, setPlaces] = useState<Place[]>([]);
  const [found, setFound] = useState<Found>({ state: 'idle', listings: [] });
  const auth = useAuth();
  const [recent, setRecent] = useState<string[]>([]);
  useEffect(() => {
    void (async () => setRecent(await recentSearches()))();
  }, []);
  // Roxi Core reads the words as they are typed; she stays silent until the member sends them.
  const preview: Plan = plan(q, { submitted: false, signedIn: auth.status === 'signed_in', agentAvailable: true });
  const searchAction = preview.actions.find((a) => a.do === 'search');
  const placed = searchAction?.do === 'search' && searchAction.civ ? civilizationById(searchAction.civ) : undefined;
  const scopeKey = placed ? placed.scopes.join(',') : LISTING_SCOPES.join(',');
  const query = searchAction?.do === 'search' ? searchAction.query : q.trim();
  useEffect(() => {
    const words = query.trim();
    if (words.length < MIN_QUERY) {
      setFound({ state: 'idle', listings: [] });
      return undefined;
    }
    let alive = true;
    setFound((f) => ({ ...f, state: 'busy' }));
    const t = setTimeout(() => {
      void (async () => {
        const r = await findListings(words, scopeKey.split(','));
        if (alive) setFound(r);
      })();
    }, LISTING_WAIT_MS);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [query, scopeKey]);

  /** The member sent the words: Roxi Core's plan is carried out (validated actions only). */
  const submit = () => {
    const p = plan(q, { submitted: true, signedIn: auth.status === 'signed_in', agentAvailable: true });
    const first = p.actions[0];
    if (!first) return;
    if (first.do === 'open') {
      emitCiv({ type: 'open', id: first.civ, by: 'search' });
      nav.push(first.target.kind === 'district' ? { name: 'district', id: first.target.id } : { name: 'web', path: first.target.path });
      return;
    }
    if (first.do === 'home') {
      nav.home();
      return;
    }
    if (first.do === 'handoff') {
      nav.push({ name: 'roxi', ask: first.text });
      return;
    }
    void rememberSearch(first.query);
  };
  const openTarget = preview.actions.find((a) => a.do === 'open');
  useEffect(() => {
    if (q.trim().length < 2) return setPlaces([]);
    const t = setTimeout(() => searchPlaces(q.trim()).then(setPlaces).catch(() => setPlaces([])), 250);
    return () => clearTimeout(t);
  }, [q]);
  const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const districts = q ? DISTRICTS.filter((d) => norm(`${d.name.es} ${d.line.es}`).includes(norm(q))) : DISTRICTS.filter((d) => d.essential);
  return (
    <Screen overline="Buscar" title="Encuentra">
      <Field value={q} onChangeText={setQ} onSubmitEditing={submit} placeholder="Qué buscas: una moto, un trabajo, un plomero…" autoFocus returnKeyType="search" accessibilityLabel="Buscar" />
      {!q && recent.length ? (
        <View style={{ gap: space[1] }}>
          <T variant="micro" tone="tertiary">Lo último que buscaste</T>
          <HoloPanel depth="panel" style={{ paddingHorizontal: space[4] }}>
            {recent.map((r) => <Row key={r} icon="search" title={r} onPress={() => setQ(r)} />)}
          </HoloPanel>
        </View>
      ) : null}
      {preview.intent.kind === 'urgent' ? <T variant="body" color={palette.roxi}>Si una vida está en peligro, llama ya a los servicios de emergencia de tu país.</T> : null}
      {preview.intent.kind === 'greet' ? <T variant="caption" color={palette.roxi}>Hola. Dime qué buscas y te llevo.</T> : null}
      {openTarget?.do === 'open' ? (
        <HoloPanel depth="panel" accent={palette.roxi} style={{ paddingHorizontal: space[4] }}>
          <Row icon="chevron" title={`Ir a ${civilizationById(openTarget.civ)?.name ?? ''}`} detail="Roxi te lleva" onPress={submit} />
        </HoloPanel>
      ) : null}
      {placed ? <T variant="caption" tone="tertiary">Roxi busca en {placed.name}</T> : null}
      {preview.intent.kind === 'ask' && q.trim().length >= MIN_QUERY ? (
        <HoloPanel depth="panel" accent={palette.roxi} style={{ paddingHorizontal: space[4] }}>
          <Row icon="roxi" title="Pregúntale a Roxi" detail="Para preguntas que necesitan pensar" onPress={() => nav.push({ name: 'roxi', ask: q.trim() })} />
        </HoloPanel>
      ) : null}
      {found.state === 'busy' ? <T variant="caption" tone="tertiary">Buscando en Yavaya…</T> : null}
      {found.state === 'signed-out' ? <T variant="caption" tone="secondary">Entra a tu cuenta (Más → Tu cuenta) para buscar anuncios, trabajos y servicios.</T> : null}
      {found.state === 'done' && found.listings.length === 0 ? <T variant="caption" tone="tertiary">No hay anuncios con esas palabras todavía.</T> : null}
      {found.listings.length ? (
        <View style={{ gap: space[2] }}>
          <T variant="micro" tone="tertiary">Anuncios</T>
          <ListingStage listings={found.listings} accent={palette.roxi} onOpen={(l) => nav.push({ name: 'web', path: l.source.path })} />
        </View>
      ) : null}
      {districts.length ? (
        <HoloPanel depth="panel" style={{ paddingHorizontal: space[4] }}>
          {districts.map((d) => (
            <Row key={d.id} icon={d.glyph} title={d.name.es} detail={d.line.es} onPress={() => nav.push({ name: 'district', id: d.id })} />
          ))}
        </HoloPanel>
      ) : null}
      {places.length ? (
        <View style={{ gap: space[2] }}>
          <T variant="micro" tone="tertiary">Lugares</T>
          <HoloPanel depth="panel" style={{ paddingHorizontal: space[4] }}>
            {places.slice(0, 8).map((p) => (
              <Row key={p.id} icon="location" title={p.name} detail={`${p.kind} · ${p.context}`} onPress={() => nav.push({ name: 'map', iso: COUNTRY_ISO[p.code.split('.').slice(0, 2).join('.')] })} />
            ))}
          </HoloPanel>
        </View>
      ) : null}
    </Screen>
  );
}
