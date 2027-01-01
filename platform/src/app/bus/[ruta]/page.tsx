import { publicAlternates } from '@/server/seo';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { getTranslator } from '@/i18n/server';
import { BUS_PAGE, busNetwork, routePage } from '@/server/domains/bus/data';
import { frameOf, pathOf, place, streets, viewOf } from '@/ui/bus/draw';
import { BusMap } from '@/ui/bus/map';
import { hoursOn, routeOf, routes, stopName, type Line } from '@/ui/bus/network';
import { Plate } from '@/ui/bus/plate';
import { sayClock } from '@/ui/bus/say';
import { AppShell } from '@/ui/components/app-shell';
import { formatLocalPrice } from '@/ui/mercadito/format';
import { sayFull } from '@/ui/plans/say';
import { shellContext } from '@/ui/shell-context';
import '../bus.css';

type Asked = { params: Promise<{ ruta: string }> };
/** How finely the other streets are drawn behind it, in metres: they are only there to know where one is. */
const [BEHIND, SHAPE] = [140, 1.12];
const DAYS = ['week', 'saturday', 'sunday'] as const;
const linesOf = cache((asked: string): Line[] => routeOf(busNetwork(), decodeURIComponent(asked)));

export async function generateMetadata({ params }: Asked): Promise<Metadata> {
  const [{ t }, { ruta }] = await Promise.all([getTranslator(), params]);
  const [line] = linesOf(ruta);
  if (!line) return {};
  const [title, description] = [t('bus.route.meta', { route: line.ref }), t('bus.route.description', { route: line.ref, from: line.from, to: line.to, n: line.stops.length })];
  const [url, images] = [routePage(line.ref), [{ url: '/share/bus.jpg', width: 1200, height: 630 }]];
  return { title, description, alternates: await publicAlternates(url), openGraph: { title, description, url, images } };
}
export const dynamic = 'force-dynamic';

/** Where a route passes, both ways, when it leaves and what it costs (docs/BUS.md). Drawn here: it works on any telephone. */
export default async function RoutePage({ params }: Asked) {
  const [{ t, locale, language, theme, member }, { ruta }] = await Promise.all([shellContext(), params]);
  const lines = linesOf(ruta);
  const [line] = lines;
  if (!line) notFound();
  const network = busNetwork();
  const frame = frameOf(network);
  const at = (one: Line, nth: number) => place(frame, network.stops[one.stops[nth]!]!.at);
  const drawn = {
    roads: lines.map((one) => ({ d: pathOf(frame, one.path), colour: one.colour })), walks: [],
    dots: lines.flatMap((one) => one.stops.map((_, nth) => ({ at: at(one, nth), colour: one.colour }))),
    marks: [{ at: at(line, 0), kind: 'on' as const, text: line.from }, { at: at(line, line.stops.length - 1), kind: 'on' as const, text: line.to }],
  };
  const others = (one: Line, nth: number) => [...new Set(network.stops[one.stops[nth]!]!.lines.map(([id]) => network.lines[id]!.ref))].filter((ref) => ref !== line.ref);
  const between = ([first, last]: readonly [number, number]) => t('bus.route.between', { first: sayClock(first), last: sayClock(last) });
  return (
    <AppShell t={t} language={language} theme={theme} member={member}>
      <article className="bus is-route">
        <header>
          <h1><Plate large route={line.ref} colour={line.colour} /><span>{t('bus.route.title', { route: line.ref })}</span></h1>
          <p>{line.from}<br />{line.to}</p>
          <p className="bus-do"><Link className="bus-go" href={BUS_PAGE}>{t('bus.route.find')}</Link></p>
        </header>
        <BusMap view={viewOf(frame, lines.flatMap(({ path }) => path), SHAPE)} streets={streets(network, frame, BEHIND)} water={network.water.map((ring) => pathOf(frame, ring))} drawn={drawn} label={t('bus.map.route', { route: line.ref })} lake={t('bus.map.lake')} up={t('bus.map.up')} />
        <section className="bus-when"><h2>{t('bus.route.hours')}</h2>
          <div>{lines.map((one) => (
            <table key={one.id}><caption>{t('bus.route.leaves', { place: one.from })}</caption><tbody>
              {one.hours ? DAYS.map((day, i) => <tr key={day}><th scope="row">{t(`bus.route.${day}`)}</th><td>{between(hoursOn(one, i as 0 | 1 | 2)!)}</td></tr>) : <tr><td>{t('bus.hours.none')}</td></tr>}
            </tbody></table>
          ))}</div>
          <p className="bus-sum"><span>{t('bus.fare')} <b>{formatLocalPrice(line.fare, 'NIO', locale)}</b></span><span>{t('bus.route.whole', { n: line.min })}</span></p>
        </section>
        <div className="bus-ways">{lines.map((one) => (
          <section key={one.id}><h2>{t('bus.route.way', { from: one.from, to: one.to })}</h2><p>{t('bus.route.count', { n: one.stops.length })}</p>
            <ol className="bus-stops">{one.stops.map((_, nth) => { const also = others(one, nth); return <li key={nth}><b>{stopName(network, one, nth)}</b>{also.length ? <span>{t('bus.route.also', { routes: also.join(', ') })}</span> : null}</li>; })}</ol>
          </section>
        ))}</div>
        <section className="bus-lines"><h2>{t('bus.route.others')}</h2><ul className="is-short">{routes(network).filter((ref) => ref !== line.ref).map((ref) => <li key={ref}><Link href={routePage(ref)} prefetch={false} aria-label={t('bus.route.title', { route: ref })}><Plate route={ref} colour={routeOf(network, ref)[0]!.colour} /></Link></li>)}</ul></section>
        <p className="bus-small">{t('bus.about', { date: sayFull(network.date, locale) })} <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">{t('bus.about_link')}</a></p>
      </article>
    </AppShell>
  );
}
