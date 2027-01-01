import { db } from '@/server/db/client';
import { lookEnabled } from '@/server/domains/platform/looks';
import { districtPulse } from '@/server/domains/discovery/pulse';
import { fromStoreApp } from '@/server/store-visit';
import { chosenPlace } from '@/server/place-choice';
import { FirstLightBody } from '@/ui/first-light/first-light';
import { siteContext } from '@/ui/site/context';
import { SiteShell } from '@/ui/site/site-shell';
import { SOCIAL } from '@/config/social';
import { HomeBody } from '@/ui/site/home';
import { OldHomeStyles } from '@/ui/site/old-home-styles';
import { PlazaHome } from '@/ui/plaza/home';
import { byNight, cityHere, plazaOn } from '@/ui/plaza/look';
import { CityHome } from '@/ui/ciudad/home';
import { offerOf, plansAvailable } from '@/server/domains/plans/base';
import { JsonLd } from '@/ui/site/json-ld';
import { locationBarProps } from '@/ui/site/location-props';
import { servedCountryNames, siteUrl } from '@/server/seo';

/**
 * Yavaya home: the city by night (ui/ciudad/home.tsx) or "la plaza" by day
 * (ui/plaza/home.tsx), both in docs/LOOK.md, while the owner's switches say so
 * (Admin → Diseño del sitio); otherwise, as it was until 31
 * December 2026: the First Light (ui/first-light, docs/FIRST-LIGHT.md) or,
 * with that switch off too, the owner's design of 31 October 2026
 * (ui/site/home.tsx). Turning a switch off is the way back, without a deploy;
 * all three stay in the tree for that. The design of October's district cards
 * gain depth while another switch says so (ui/depth).
 *
 * Deliberately honest: every district card leads into the district itself,
 * one that is not open says so, the search is Mercadito's and labelled as
 * such, and nothing here claims activity, membership numbers or transactions
 * that do not exist.
 */
export default async function HomePage() {
  const { c, t, locale, language, theme, member } = await siteContext();
  const base = siteUrl();
  const talk = !(await fromStoreApp());
  const now = new Date();
  const [countries, location, firstLight, guardian2, depth, play, focus, place, plaza, night, city] = await Promise.all([
    servedCountryNames(),
    locationBarProps(t, locale),
    lookEnabled(db(), 'home'),
    lookEnabled(db(), 'guardian'),
    lookEnabled(db(), 'depth'),
    lookEnabled(db(), 'play'),
    lookEnabled(db(), 'focus'),
    chosenPlace(locale),
    plazaOn(),
    byNight(),
    cityHere(),
  ]);
  // The cards' real activity, near the visitor's chosen place (docs/DISTRICT-FOCUS.md).
  const pulse = focus && (plaza || !firstLight) ? await districtPulse(db(), { locationCode: place?.code ?? null }) : null;
  // The plan for businesses: where it can be taken, and never in Google Play's app, where it does not exist.
  const offer = plaza && talk && plansAvailable() ? await offerOf(db(), now) : null;
  return (
    <SiteShell c={c} t={t} language={language} theme={theme} member={member} current="home" home>
      {plaza ? null : <OldHomeStyles />}
      <JsonLd
        data={[
          {
            '@context': 'https://schema.org',
            '@type': 'Organization',
            name: 'Yavaya',
            url: base,
            logo: `${base}/icon-512.png`,
            sameAs: [SOCIAL.instagram.url, SOCIAL.whatsappChannel.url],
            description: 'La plaza de Centroamérica: aquí la gente compra, vende, encuentra trabajo, pide un servicio y se ayuda entre vecinos.',
            ...(countries.length ? { areaServed: countries } : {}),
            contactPoint: [{ '@type': 'ContactPoint', telephone: '+505-5836-5522', contactType: 'customer support', availableLanguage: ['Spanish', 'English'] }],
          },
          {
            '@context': 'https://schema.org',
            '@type': 'WebSite',
            name: 'Yavaya',
            url: base,
            inLanguage: 'es',
            // The hero's search is Mercadito's: say so to search engines as well.
            potentialAction: { '@type': 'SearchAction', target: `${base}/mercadito?q={search_term_string}`, 'query-input': 'required name=search_term_string' },
          },
        ]}
      />
      {city ? (
        <CityHome c={c} t={t} locale={locale} talk={talk} pulse={pulse} offer={offer} name={member?.displayName || null} />
      ) : plaza ? (
        <PlazaHome c={c} t={t} locale={locale} night={night} now={now} name={member?.displayName || null} talk={talk} pulse={pulse} offer={offer} />
      ) : firstLight ? (
        <FirstLightBody talk={talk} c={c} t={t} signedIn={Boolean(member)} location={location} guardian={guardian2 ? 'second' : 'first'} />
      ) : (
        <HomeBody talk={talk} c={c} t={t} signedIn={Boolean(member)} location={location} depth={depth} play={play} pulse={pulse} />
      )}
    </SiteShell>
  );
}
