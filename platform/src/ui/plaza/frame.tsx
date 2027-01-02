import Link from 'next/link';
import type { CSSProperties, ReactNode } from 'react';
import { setLanguageAction, setThemeAction, signOutAction } from '@/app/settings/actions';
import { isClosed } from '@/config/app-store';
import { SOCIAL } from '@/config/social';
import type { MessageKey, Translator } from '@/i18n';
import type { SiteContent } from '@/i18n/site';
import type { LanguagePreference, ThemePreference } from '@/server/preferences';
import { GoogleButton } from '@/ui/components/google-button';
import { SegmentedControl } from '@/ui/components/segmented-control';
import { PAGE_PATHS, type PageId } from '@/ui/site/blocks';
import { BrandMark } from '@/ui/site/brand-mark';
import { Icon, type IconName } from '@/ui/site/icons';
import { LocationBar } from '@/ui/site/location-bar';
import type { locationBarProps } from '@/ui/site/location-props';
import type { ShellMember } from '@/ui/site/site-shell';
import { WhatsAppChannelLink } from '@/ui/site/whatsapp-channel-link';
import { Miniature } from '@/ui/ciudad/picture';
import { EVERYDAY, HOUSES, houseOf } from './houses';
import { MenuShut } from './menu-shut';
import { Pic } from './pic';

/**
 * The frame around every page while the site is "la plaza" (docs/LOOK.md): a header with one way in and one menu, a bar for the
 * thumb, and a foot with the whole street. What the menus list is written once, here, for both.
 *
 * From Google Play's app the shops and Roxi's pages do not exist (config/app-store.ts), so they are not listed.
 */
export type Frame = {
  c: SiteContent; t: Translator; member: ShellMember; current?: PageId; language: LanguagePreference; theme: ThemePreference;
  ways: { login: string; register: string; google: string }; google: boolean; location: Awaited<ReturnType<typeof locationBarProps>>;
  /** Whether Mirador is open to whoever is looking. */
  mirador: boolean;
  /** False for a visit from Google Play's app. */
  shops: boolean;
  /** Off on the pages that are the way in themselves. */
  entrance: boolean;
  /** The plaza by night is a city (ui/ciudad): the same frame, with what it says and shows there. */
  city: boolean;
};

const everyday = ({ t, shops }: Pick<Frame, 't' | 'shops'>) => EVERYDAY.filter(({ href }) => shops || !isClosed(href)).map(({ key, href }) => ({ href, label: t(`plaza.everyday.${key}` as MessageKey) }));
/** Yavaya's own pages, in the order in which somebody new asks for them. */
const ABOUT: readonly PageId[] = ['about', 'help', 'trust', 'reputation', 'guide', 'status', 'transparency', 'roadmap', 'plans', 'pricing', 'tokens', 'studio', 'privacy', 'terms'];
const about = ({ c, shops }: Pick<Frame, 'c' | 'shops'>) => ABOUT.filter((id) => shops || !isClosed(PAGE_PATHS[id])).map((id) => ({ id, href: PAGE_PATHS[id], label: c.nav[id] }));

function Houses({ t, here }: { t: Translator; here?: string }) {
  return <ul className="pz-houses">{HOUSES.map(({ key, href, name, sign }) => <li key={key}><Link href={href} prefetch={false} aria-current={key === here ? 'page' : undefined} style={{ '--sign': sign } as CSSProperties}>{t(name)}</Link></li>)}</ul>;
}

export function PlazaTop({ here, ...props }: Frame & { /** The district they are in. */ here?: string }) {
  const { c, t, member, current, language, theme, ways, google, location, mirador, shops, entrance, city } = props;
  const nav: Array<{ href: string; label: string; id?: PageId }> = [
    { id: 'districts', href: PAGE_PATHS.districts, label: c.nav.districts },
    { href: '/#dia-a-dia', label: t('plaza.everyday.title') },
    { id: 'trust', href: PAGE_PATHS.trust, label: c.nav.trust },
    { id: 'help', href: PAGE_PATHS.help, label: c.nav.help },
  ];
  return (
    <header className="top pz-top">
      <div className="wrap pz-top-in">
        <Link className="brand" href="/" aria-label={`${c.ui.brand} — ${c.nav.home}`}>
          <BrandMark size={38} />
          <span>YAVAYA</span>
        </Link>
        <nav className="pz-nav" aria-label={c.ui.navLabel}>
          {nav.map(({ id, href, label }) => <Link key={href} href={href} aria-current={id && id === current ? 'page' : undefined}>{label}</Link>)}
        </nav>
        <div className="pz-tools">
          <div className="pz-place"><LocationBar {...location} detail={!city} empty={city ? t('ciudad.place') : undefined} /></div>
          {member ? (
            <>
              <Link className="pz-tool" href="/notifications" aria-label={member.unread ? t('notifications.bell_unread', { count: member.unread }) : t('notifications.title')}>
                <Icon name="bell" />
                {member.unread ? <span className="pz-count">{member.unread > 99 ? '99+' : member.unread}</span> : null}
              </Link>
              <Link className="pz-tool pz-me" href="/account"><Icon name="id" /><span>{member.displayName || member.yayId}</span></Link>
            </>
          ) : entrance ? (
            <>
              <Link className="btn btn-gold pz-in" href={ways.login}>{t('auth.submit_login')}</Link>
              <Link className="btn btn-line pz-join" href={ways.register}>{t('auth.bar.register')}</Link>
            </>
          ) : null}
          <details className="pz-menu">
            <summary className="pz-tool" aria-label={c.ui.menuOpen}><Icon name="menu" /><span>{t('plaza.menu')}</span></summary>
            <div className="pz-panel">
              <MenuShut />
              <section>
                <h2>{t('plaza.menu.account')}</h2>
                {member ? (
                  <ul>
                    <li><Link href="/account">{member.displayName || member.yayId}</Link></li>
                    <li><Link href="/notifications">{t('notifications.title')}</Link></li>
                    {member.owner ? <li><Link href="/admin">{t('nav.panel')}</Link></li> : null}
                    {mirador ? <li><Link href="/mirador">{t('mirador.nav')}</Link></li> : null}
                    {shops ? <li><Link href="/account/tokens#paquetes">{t('plaza.menu.tokens', { count: member.tokens ?? 0 })}</Link></li> : null}
                    <li><Link href="/settings">{t('settings.title')}</Link></li>
                    <li><form action={signOutAction}><button type="submit">{t('auth.sign_out')}</button></form></li>
                  </ul>
                ) : (
                  <div className="pz-enter">
                    <Link className="btn btn-gold" href={ways.login}>{t('auth.submit_login')}</Link>
                    <Link className="btn btn-line" href={ways.register}>{t('auth.bar.register')}</Link>
                    {google ? <GoogleButton href={ways.google} label={t('auth.google.continue')} /> : null}
                    {mirador ? <Link href="/mirador">{t('mirador.nav')}</Link> : null}
                  </div>
                )}
              </section>
              <section className="is-wide">
                <h2>{c.nav.districts}</h2>
                <Houses t={t} here={here} />
              </section>
              <section className="is-wide">
                <h2>{t('plaza.everyday.title')}</h2>
                <ul className="is-two">
                  {everyday(props).map(({ href, label }) => <li key={href}><Link href={href} prefetch={false}>{label}</Link></li>)}
                  {shops ? <li><Link href={PAGE_PATHS.chat} prefetch={false}>{c.nav.chat}</Link></li> : null}
                </ul>
              </section>
              <section>
                <h2>{t('plaza.nav.about')}</h2>
                <ul className="is-two">{about(props).map(({ id, href, label }) => <li key={href}><Link href={href} prefetch={false} aria-current={id === current ? 'page' : undefined}>{label}</Link></li>)}</ul>
              </section>
              <section className="pz-set">
                <h2>{t('plaza.menu.settings')}</h2>
                <div className="pz-place-in"><LocationBar {...location} detail /></div>
                {/* Both of its faces are written here, and which one is seen goes by whether it is pressed (ui/ciudad/listening.ts wires it). */}
                {city ? <button type="button" id="cy-ear" className="cy-ear" data-ear="" aria-pressed="false"><span><Icon name="silent" />{t('ciudad.sound.on')}</span><span><Icon name="sound" />{t('ciudad.sound.off')}</span></button> : null}
                <SegmentedControl action={setLanguageAction} name="language" legend={t('common.language')} current={language} options={[{ value: 'auto', label: t('common.language.auto'), hint: t('common.language.auto_hint') }, { value: 'es', label: t('common.language.es') }, { value: 'en', label: t('common.language.en') }]} />
                {/* The street has two ways to be seen, and not three: whoever has said nothing sees it by day. The city has one. */}
                {city ? null : <SegmentedControl action={setThemeAction} name="theme" legend={t('common.theme')} current={theme === 'system' ? 'light' : theme} options={[{ value: 'light', label: t('plaza.menu.theme.system') }, { value: 'dark', label: t('plaza.menu.theme.dark') }]} />}
              </section>
            </div>
          </details>
        </div>
      </div>
    </header>
  );
}

/** Five places for the thumb. Selling is in the middle, because it is what fills the rest; in the city, whatever somebody wants to publish. */
export function PlazaDock({ c, t, member, current, ways, mirador, city }: Frame) {
  const fourth: { href: string; icon: IconName; label: string; id?: PageId } = member?.owner
    ? { href: '/admin', icon: 'grid', label: t('nav.panel') }
    : mirador ? { href: '/mirador', icon: 'mirador', label: t('mirador.nav') } : { id: 'trust', href: PAGE_PATHS.trust, icon: 'shield', label: c.nav.trust };
  const items: Array<{ href: string; icon: IconName; label: string; id?: PageId; main?: true }> = [
    { id: 'home', href: '/', icon: 'home', label: c.nav.home },
    { id: 'districts', href: PAGE_PATHS.districts, icon: 'store', label: c.nav.districts },
    city ? { href: '/publicar', icon: 'plus', label: t('ciudad.dock.publish'), main: true } : { href: '/mercadito/publish', icon: 'plus', label: t('plaza.sell'), main: true },
    fourth,
    { href: member ? '/account' : ways.login, icon: 'id', label: member ? t('plaza.menu.account') : t('nav.sign_in') },
  ];
  return (
    <nav className="dock pz-dock" aria-label={c.ui.dockLabel}>
      {items.map(({ href, icon, label, id, main }) => (
        <Link key={href} href={href} prefetch={false} className={main ? 'is-main' : undefined} aria-current={id && id === current ? 'page' : undefined}>
          <i><Icon name={icon} /></i>
          <span>{label}</span>
        </Link>
      ))}
    </nav>
  );
}

export function PlazaFoot(props: Frame & { night: boolean }) {
  const { c, t, night, shops, city } = props;
  return (
    <footer className="pz-foot">
      {/* The whole street; or the fifteen places of the city, one beside the other. */}
      {city && night ? <div className="cy-row-end" aria-hidden="true">{HOUSES.map(({ key }) => <Miniature key={key} house={key} small />)}</div> : <div className="pz-row-end" aria-hidden="true"><Pic name={night ? 'fila-n' : 'fila'} width={1800} height={200} /></div>}
      <div className="wrap pz-foot-in">
        <div className="pz-foot-brand">
          <Link className="brand" href="/"><BrandMark size={44} /><span>YAVAYA</span></Link>
          <p>{c.ui.footer.about}</p>
          <p><a href={c.ui.footer.whatsappHref} rel="noopener">{c.ui.footer.contact} · {c.ui.footer.whatsappLabel}</a></p>
          <p><a href={SOCIAL.instagram.url} target="_blank" rel="noopener">{c.ui.footer.instagram} · @{SOCIAL.instagram.handle}</a></p>
          <WhatsAppChannelLink t={t} compact />
        </div>
        <nav aria-label={c.nav.districts}><h2>{c.nav.districts}</h2><Houses t={t} /></nav>
        <nav aria-label={t('plaza.everyday.title')}><h2>{t('plaza.everyday.title')}</h2><ul>{everyday(props).map(({ href, label }) => <li key={href}><Link href={href} prefetch={false}>{label}</Link></li>)}{shops ? <li><Link href={PAGE_PATHS.chat} prefetch={false}>{c.nav.chat}</Link></li> : null}</ul></nav>
        <nav aria-label={t('plaza.nav.about')}><h2>{t('plaza.nav.about')}</h2><ul>{about(props).map(({ href, label }) => <li key={href}><Link href={href} prefetch={false}>{label}</Link></li>)}</ul></nav>
      </div>
      <div className="wrap pz-foot-base">
        <p>{c.ui.footer.copy} · {c.ui.footer.honest}</p>
        <p>{t(city && night ? 'ciudad.foot.pictures' : 'plaza.foot.pictures')} {t('place.attribution')}</p>
      </div>
    </footer>
  );
}

/**
 * What a page is inside of. `.site` stays as it is: every page's own rules look for it. `data-home` is the first page of the city,
 * which has its own sky and its own Roxi (ui/ciudad).
 */
export function PlazaPage({ frame, night, before, after, tone, district, house, focus, children }: { frame: Frame; night: boolean; before?: ReactNode; after?: ReactNode; tone?: string; district?: string; /** Whose paint the page takes, when neither of the two before says it. */ house?: string; focus: boolean; children: ReactNode }) {
  const its = houseOf(house ?? tone ?? district);
  return (
    <div className="site pz" data-district={district} data-tone={tone} data-house={its?.key} style={its && !(frame.city && night) ? ({ '--house': night ? its.night : its.sign } as CSSProperties) : undefined} data-focus={focus ? '' : undefined} data-home={frame.city && frame.current === 'home' ? '' : undefined}>
      <a className="skip" href="#main">{frame.c.ui.skip}</a>
      {before}
      <PlazaTop {...frame} here={its?.key} />
      <main id="main" className={tone ? `tone-${tone}` : undefined}>{children}</main>
      {after}
      <PlazaFoot {...frame} night={night} />
      <PlazaDock {...frame} />
    </div>
  );
}
