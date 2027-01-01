import type { Metadata, Viewport } from 'next';
import { headers } from 'next/headers';
import { resolveLocale, resolveThemeAttribute } from '@/server/preferences';
import { themeAttributeAt } from '@/config/preferences';
import { ThemeKeeper } from '@/ui/site/theme-keeper';
import { RoxiRoot } from '@/ui/roxi/roxi-root';
import { FormCheck, type FormCheckLabels } from '@/ui/site/form-check';
import { ClientErrors } from '@/ui/components/client-errors';
import { createTranslator } from '@/i18n';
import { db } from '@/server/db/client';
import { lookEnabled } from '@/server/domains/platform/looks';
import { cityOn } from '@/server/city';
import { CityStyles } from '@/ui/ciudad/styles';
import { byNight, plazaOn } from '@/ui/plaza/look';
import { OldWorldsStyles } from '@/ui/site/old-worlds-styles';
import { ERROR_TEXTS_ID, errorTexts } from '@/i18n/error-texts';
import { siteUrl } from '@/server/seo';
import './globals.css';

/**
 * Site-wide metadata. Read per request (not at build), because the Google
 * Search Console verification code is an environment variable the owner
 * sets on the host: GOOGLE_SITE_VERIFICATION.
 *
 * The share card and the icons live in /public, in two sets: the owner's new
 * logo and the seal before it, chosen by the "logo" look switch. Pages set their own
 * title and description; Open Graph has no title here on purpose, so sharing
 * a page shows that page's own title rather than the site's.
 */
export async function generateMetadata(): Promise<Metadata> {
  const verification = process.env.GOOGLE_SITE_VERIFICATION?.trim();
  /*
   * One address per page: the path without its query string, so filters and
   * sort orders (`?category=…`) count as the page they filter. Rendered as a
   * tag, not a header: the host's edge merges duplicate Link headers.
   */
  const [[pathname, named], locale, newLogo, plaza, city] = await Promise.all([(async () => { const h = await headers(); return [h.get('x-pathname') ?? '/', h.get('x-lang')] as const; })(), resolveLocale(), lookEnabled(db(), 'logo'), plazaOn(), cityOn()]);
  // The owner's new logo while its switch is on (Admin → Diseño del sitio); the seal's files otherwise, untouched.
  const brand = newLogo
    ? { favicon: '/logo-favicon.ico', icon: '/logo-icon-192.png', apple: '/logo-apple-touch-icon.png', card: '/og-logo.jpg' }
    : { favicon: '/favicon.ico', icon: '/icon-192.png', apple: '/apple-touch-icon.png', card: '/og.jpg' };
  // What a shared link shows: what whoever opens it will see first.
  if (plaza) brand.card = city ? '/ciudad/compartir.jpg' : '/calle/compartir.jpg';
  const path = pathname === '/' ? '/' : pathname.replace(/\/$/, '');
  /*
   * Each language its own address (hreflang): Spanish, the default, at the bare path; English at `?lang=en`
   * (middleware.ts). An English page names itself as canonical, so the two are not folded into one. The home page's are
   * written by hand in the page (HomeAddresses): of an address that is only "/", Next keeps no query, and so the English
   * home page called itself the Spanish one and Google had never heard of it.
   */
  const english = `${path}?lang=en`;
  const canonical = named === 'en' ? english : path;
  // The default title and description speak the visitor's language, like the page under them.
  const t = createTranslator(locale);
  return {
    metadataBase: new URL(process.env.APP_URL ?? 'https://yavaya.lat'),
    title: {
      default: t('meta.title'),
      template: '%s · Yavaya',
    },
    description: t('meta.description'),
    icons: {
      icon: [
        { url: brand.favicon, sizes: '48x48' },
        { url: brand.icon, sizes: '192x192', type: 'image/png' },
      ],
      apple: [{ url: brand.apple, sizes: '180x180' }],
    },
    manifest: '/manifest.webmanifest',
    ...(path === '/' ? {} : { alternates: { canonical, languages: { es: path, en: english, 'x-default': path } } }),
    applicationName: 'Yavaya',
    formatDetection: { telephone: false },
    openGraph: {
      type: 'website',
      siteName: 'Yavaya',
      locale: locale === 'en' ? 'en_US' : 'es_LA',
      alternateLocale: [locale === 'en' ? 'es_LA' : 'en_US'],
      images: [{ url: brand.card, width: 1200, height: 630, alt: t('meta.title') }],
    },
    twitter: { card: 'summary_large_image', images: [brand.card] },
    ...(verification ? { verification: { google: verification } } : {}),
  };
}

/** The two addresses of the home page, which React takes up to the head of the page. */
function HomeAddresses({ english }: { english: boolean }) {
  const home = siteUrl(); const inEnglish = `${home}/?lang=en`;
  return (
    <>
      <link rel="canonical" href={english ? inEnglish : home} />
      <link rel="alternate" hrefLang="es" href={home} />
      <link rel="alternate" hrefLang="en" href={inEnglish} />
      <link rel="alternate" hrefLang="x-default" href={home} />
    </>
  );
}

/*
 * Phones get a phone layout. Until 20 October 2026 every visitor was served
 * the desktop page at a fixed 1200px, which a phone shrank to a third of its
 * size — body text near five pixels. The owner reversed that once it was seen
 * on a real phone. The stylesheets are mobile-first (min-width queries), so
 * device-width is all it takes. Zoom stays enabled.
 */
export async function generateViewport(): Promise<Viewport> {
  // The bar of the telephone takes the colour of the page under it: white by day, the evening's blue for whoever chose dark.
  const [plaza, night, city] = await Promise.all([plazaOn(), byNight(), cityOn()]);
  return { width: 'device-width', initialScale: 1, themeColor: !plaza ? '#071b22' : !night ? '#ffffff' : city ? '#020606' : '#121a2c' };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [locale, theme, requestHeaders, plaza, city] = await Promise.all([resolveLocale(), resolveThemeAttribute(), headers(), plazaOn(), cityOn()]);
  const themeHere = themeAttributeAt(requestHeaders.get('x-pathname'), theme, city);

  /*
   * The theme is resolved on the server before the first byte, so the correct
   * palette is in the very first paint — no flash of the wrong theme, and no
   * render-blocking inline script to prevent one.
   *
   * `theme` is null when the member follows their device, in which case no
   * attribute is set and the stylesheet's `prefers-color-scheme` rules apply.
   */
  // `<` is escaped so the text can never close the element.
  const t = createTranslator(locale);
  const errorJson = JSON.stringify(errorTexts(t)).replace(/</g, '\\u003c');
  const formCheck: FormCheckLabels = {
    summaryOne: t('form.check.summary_one'),
    summaryMany: t('form.check.summary_many', { count: '{count}' }),
    required: t('form.check.required'),
    choose: t('form.check.choose'),
    file: t('form.check.file'),
    checkbox: t('form.check.checkbox'),
    email: t('form.check.email'),
    tooShort: t('form.check.too_short', { min: '{min}' }),
    tooLong: t('form.check.too_long', { max: '{max}' }),
    tooLow: t('form.check.too_low', { min: '{min}' }),
    tooHigh: t('form.check.too_high', { max: '{max}' }),
    number: t('form.check.number'),
    format: t('form.check.format'),
  };
  // The word in the corner of illustrative photographs (ArtNote in src/ui/site/art.tsx), read by site.css.
  const artNote = { ['--art-note' as string]: JSON.stringify(t('art.note')) } as React.CSSProperties;
  return (
    <html lang={locale} data-theme={themeHere ?? undefined} data-look={plaza ? 'plaza' : undefined} data-city={city ? '' : undefined} style={artNote}>
      <body>
        {(requestHeaders.get('x-pathname') ?? '/') === '/' ? <HomeAddresses english={requestHeaders.get('x-lang') === 'en'} /> : null}
        {plaza ? null : <OldWorldsStyles />}
        {/* The plaza's night, where it is a city (docs/LOOK.md): its rules ask for the night too, so a visit by day keeps the day. */}
        {city ? <CityStyles /> : null}
        {/* The error page's words, so the boundary needs no dictionary (src/i18n/error-texts.ts). Data, never run. */}
        <script id={ERROR_TEXTS_ID} type="application/json" dangerouslySetInnerHTML={{ __html: errorJson }} />
        {/* Santuario is candlelit whatever the member chose (config/preferences.ts); this keeps that true across navigation. */}
        <ThemeKeeper chosen={theme} city={city} />
        {/* Every form that will not send says why, field by field (src/ui/site/form-check.tsx). */}
        <FormCheck labels={formCheck} />
        {/* Errors in this browser reach the team, through Yavaya's own server (src/ui/components/client-errors.tsx). */}
        <ClientErrors />
        {children}
        {/* Roxi, the assistant: here rather than in a page so a conversation survives navigation. */}
        <RoxiRoot />
      </body>
    </html>
  );
}
