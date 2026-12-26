import 'server-only';
import { createTranslator } from '@/i18n';
import type { Executor } from '@/server/db/client';
import { BUS_PAGE, busNetwork, busPlaces, routePage } from '@/server/domains/bus/data';
import { busWords } from '@/app/bus/words';
import { meters, routeOf, stopName, type Network } from '@/ui/bus/network';
import { plan } from '@/ui/bus/plan';
import { lookFor, type Place } from '@/ui/bus/places';
import { byNow, clockOf, fareOf, refsOf, sayHours, saying, sayRoutes } from '@/ui/bus/tell';
import { BUS_RULES as R } from '@/config/business-rules';
import { formatLocalPrice } from '@/ui/mercadito/format';
import { sayFull } from '@/ui/plans/say';
import { placeCode } from '../service';
import type { BusSaid } from './bus';
import { NOTHING, type Reply, type Who } from './reply-known';

/** What she answers about the buses of Managua (docs/BUS.md): the same map and the same way of looking as the page. */
const [SHOWN, STOPS] = [8, 5];
function find(text: string): Place | null {
  const { main, shops } = busPlaces();
  return lookFor(main, text, 1)[0] ?? lookFor(shops, text, 1)[0] ?? lookFor(main, text, 1, true)[0] ?? null;
}
/** The routes that stop near a place, the nearest first. */
const passing = (network: Network, { at }: Place): string[] => [...new Set(network.stops.map((stop) => ({ stop, far: meters(stop.at, at) })).filter(({ far }) => far <= R.reach[0]).sort((a, b) => a.far - b.far).flatMap(({ stop }) => stop.lines.map(([line]) => network.lines[line]!.ref)))];

export async function answerBus(executor: Executor, said: BusSaid, { locale, now }: Who): Promise<Reply> {
  const t = createTranslator(locale);
  const say = saying(busWords(t));
  const network = busNetwork();
  const clock = clockOf(network.zone, now);
  const small = t('bus.say.note', { date: sayFull(network.date, locale) });
  const page = (label: string, values: Record<string, string> = {}) => ({ label, href: Object.keys(values).length ? `${BUS_PAGE}#${new URLSearchParams(values)}` : BUS_PAGE, strong: true as const });
  if (said.how === 'route') {
    const [line] = routeOf(network, said.route);
    if (!line) return { ...NOTHING, lines: [t('bus.say.no_route', { route: said.route }), t('bus.say.only')], links: [page(t('bus.say.page'))] };
    const step = Math.max(1, Math.floor(line.stops.length / (STOPS + 1)));
    const stops = Array.from({ length: STOPS }, (_, i) => stopName(network, line, Math.min(line.stops.length - 1, (i + 1) * step)));
    const hours = routeOf(network, said.route).map((one) => sayHours(say, one, 0, clock).text);
    return { ...NOTHING, lines: [t('bus.say.route', { route: line.ref, from: line.from, to: line.to }), ...(said.hours ? hours : [t('bus.say.route_by', { stops: [...new Set(stops)].join(', ') })])], small, links: [{ label: t('bus.say.see_route', { route: line.ref }), href: routePage(line.ref), strong: true }, { label: t('bus.say.page'), href: BUS_PAGE }] };
  }
  /** Another town: "¿qué bus va a Estelí?". A place of Managua with that name comes second. */
  const elsewhere = async (name: string): Promise<boolean> => { const town = await placeCode(executor, name, locale); return town !== null && town.name.localeCompare(name, 'es', { sensitivity: 'base' }) === 0 && !town.code.startsWith(network.city.split('.').slice(0, 3).join('.')); };
  const none = (name: string): Reply => ({ ...NOTHING, lines: [t('bus.say.none', { place: name }), t('bus.say.only')], links: [page(t('bus.say.page'))] });
  if (said.how === 'passes') {
    const place = (await elsewhere(said.at)) ? null : find(said.at);
    const refs = place ? passing(network, place) : [];
    if (!place || !refs.length) return none(said.at);
    return { ...NOTHING, lines: [capital(t('bus.say.passes', { place: place.name, routes: sayRoutes(say, refs.slice(0, SHOWN * 2), 'and') }))], small, links: [page(t('bus.say.page'), { a: place.name })] };
  }
  if (!said.to) return { ...NOTHING, lines: [], asks: t('bus.say.to'), links: [page(t('bus.say.page'), said.from ? { de: said.from } : {})] };
  if (await elsewhere(said.to)) return { ...NOTHING, lines: [t('bus.say.only')], links: [page(t('bus.say.page'))] };
  const to = find(said.to);
  if (!to) return none(said.to);
  if (!said.from) {
    const refs = passing(network, to);
    // Where they are is only known by their telephone: the page asks it there.
    return { ...NOTHING, lines: refs.length ? [capital(t('bus.say.passes', { place: to.name, routes: sayRoutes(say, refs.slice(0, SHOWN), 'and') }))] : [], ...(said.here ? {} : { asks: t('bus.say.from') }), small, links: [page(t('bus.say.page'), { a: to.name })] };
  }
  const from = find(said.from);
  if (!from) return none(said.from);
  const trips = byNow(network, plan(network, from.at, to.at), clock);
  const [trip] = trips;
  const links = [page(t('bus.say.see'), { de: from.name, a: to.name })];
  if (!trip) return { ...NOTHING, lines: [say('no_trip'), say('no_trip_why')], small, links };
  const [first, second] = trip.rides; const line = network.lines[first!.line]!;
  const name = (ride: typeof first, nth: number) => stopName(network, network.lines[ride!.line]!, nth);
  const fare = formatLocalPrice(fareOf(network, trip), 'NIO', locale);
  const hours = sayHours(say, line, first!.on, clock);
  return {
    ...NOTHING,
    lines: [
      ...(second
        ? [t('bus.say.change', { first: sayRoutes(say, refsOf(network, first!)), stop: name(first, first!.on), off: name(first, first!.off), second: sayRoutes(say, refsOf(network, second)), end: name(second, second.off) })]
        : [t('bus.say.trip', { from: from.name, to: to.name, routes: sayRoutes(say, refsOf(network, first!)) }), t('bus.say.get_on', { stop: name(first, first!.on), off: name(first, first!.off) })]),
      t(second ? 'bus.say.takes_two' : 'bus.say.takes', { n: trip.minutes, fare }),
      ...(hours.state === 'open' || hours.state === 'none' ? [] : [hours.text]),
    ],
    small, links,
  };
}
const capital = (text: string): string => text.charAt(0).toLocaleUpperCase('es') + text.slice(1);
