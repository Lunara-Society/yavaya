import { canSeeOps } from '@/server/domains/ops/queues';
import type { Metadata } from 'next';
import { getTranslator } from '@/i18n/server';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { db } from '@/server/db/client';
import { AppShell } from '@/ui/components/app-shell';
import { TrustShieldCard } from '@/ui/components/trust-shield';
import { PageScene } from '@/ui/site/art';
import { shellContext } from '@/ui/shell-context';
import { buildTrustShield } from '@/server/domains/trust/shield';
import { getBalance } from '@/server/domains/tokens/service';
import { hasPermission, isAdmin } from '@/server/domains/access/authorize';
import { recentActivity } from '@/server/domains/notifications/activity';
import { LIVE_FEED_RULES, NEW_USER_RULES } from '@/config/business-rules';
import type { MessageKey } from '@/i18n';
import { canVerifyPhones } from '@/server/domains/identity/phone/verifier';
import { whatsappAvailability } from '@/server/domains/whatsapp/service';
import { signInPath } from '@/server/auth/sign-in-path';

// The tab's title in the member's language, like the page under it.
export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTranslator();
  return { title: t('nav.member_area') };
}
export const dynamic = 'force-dynamic';

/**
 * Member area.
 *
 * Everything here is the member's real data: their Trust Shield, their token
 * balance, their monitoring state. Nothing is illustrative.
 *
 * The activity feed shows only real events. Before districts exist there are
 * none, so it shows an honest empty state rather than invented activity.
 */
export default async function AccountPage() {
  const { t, locale, language, theme, member, userId } = await shellContext();
  if (!userId || !member) redirect(await signInPath());
  const relative = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
  const ago = (at: Date) => {
    const minutes = Math.round((at.getTime() - Date.now()) / 60_000);
    if (minutes > -60) return relative.format(minutes, 'minute');
    if (minutes > -24 * 60) return relative.format(Math.round(minutes / 60), 'hour');
    return relative.format(Math.round(minutes / 1440), 'day');
  };

  const [shield, balance, activity, moderator, admin, sanctuaryReviewer, servicesReviewer, animalsReviewer, workModerator, guardian, workReviewer, ops, whatsappStaff] = await Promise.all([
    buildTrustShield(db(), userId),
    getBalance(db(), userId),
    recentActivity(db(), { limit: 20, week: true, locale }),
    hasPermission(db(), userId, 'listings.moderate'),
    isAdmin(db(), userId),
    hasPermission(db(), userId, 'sanctuary.review'),
    hasPermission(db(), userId, 'services.review'),
    hasPermission(db(), userId, 'adoptions.review'),
    hasPermission(db(), userId, 'work.moderate'),
    hasPermission(db(), userId, 'safe_space.review'),
    hasPermission(db(), userId, 'work.review'),
    canSeeOps(db(), userId),
    hasPermission(db(), userId, 'whatsapp.inbox'),
  ]);
  // Shown only to those who hold the permission; the page checks it again.
  const profileShortcut = { href: `/members/${member.yayId}`, labelKey: 'profile.mine' as MessageKey, glyph: '◉' };
  const studioShortcut = { href: '/account/profile', labelKey: 'profile.customize' as MessageKey, glyph: '✎' };
  // Phone verification is deferred (owner's decision, 20 October 2026): no
  // shortcut to a page where nothing can be verified.
  // A phone can be verified by a typed code (when an SMS provider is set) or by sending a code from WhatsApp.
  const phoneCheck = canVerifyPhones() || whatsappAvailability().receive;
  const available = SHORTCUTS.filter((shortcut) => shortcut.href !== '/account/phone' || phoneCheck);
  const shortcuts = moderator
    ? [
        profileShortcut,
        studioShortcut,
        ...available,
        { href: '/admin/mercadito', labelKey: 'nav.moderation' as MessageKey, glyph: '⚑' },
        { href: '/admin/community', labelKey: 'nav.moderation_community' as MessageKey, glyph: '⚑' },
        { href: '/admin/distritos', labelKey: 'nav.moderation_boards' as MessageKey, glyph: '⚑' },
        { href: '/admin/profiles', labelKey: 'nav.moderation_profiles' as MessageKey, glyph: '⚑' },
      ]
    : [profileShortcut, studioShortcut, ...available];
  // Everyone who reviews anything starts from the one inbox.
  if (ops) shortcuts.unshift({ href: '/admin', labelKey: 'nav.ops' as MessageKey, glyph: '◎' });
  if (sanctuaryReviewer) shortcuts.push({ href: '/admin/sanctuary', labelKey: 'nav.moderation_sanctuary' as MessageKey, glyph: '⚑' });
  if (servicesReviewer) shortcuts.push({ href: '/admin/services', labelKey: 'nav.admin_services' as MessageKey, glyph: '⚑' });
  if (workModerator || workReviewer) shortcuts.push({ href: '/admin/work', labelKey: 'nav.admin_work' as MessageKey, glyph: '⚑' });
  if (guardian) shortcuts.push({ href: '/admin/violeta', labelKey: 'nav.admin_violeta' as MessageKey, glyph: '⚑' });
  if (whatsappStaff) shortcuts.push({ href: '/admin/whatsapp', labelKey: 'nav.admin_whatsapp' as MessageKey, glyph: '✉' });
  if (animalsReviewer) shortcuts.push({ href: '/admin/animals', labelKey: 'nav.admin_animals' as MessageKey, glyph: '⚑' });

  if (!shield) redirect(await signInPath());

  const underMonitoring = shield.statusKey === 'trust.status.new_member';

  return (
    <AppShell t={t} language={language} theme={theme} member={member}>
      <section className="member-hero">
        <PageScene name="districts" className="member-hero-photo" />
        <div className="member-hero-text">
          <p className="member-hero-eyebrow">{t('nav.member_area')}</p>
          <h1>{member.displayName}</h1>
          <p>{t('account.subtitle')}</p>
          {/* The member's own role, shown only to them. It is never part of
              the public Trust Shield: authority is not a trust signal. */}
          {admin || moderator ? (
            <p className="role-badge">
              <span aria-hidden="true">⚑</span> {t(admin ? 'account.role.admin' : 'account.role.moderator')}
            </p>
          ) : null}
        </div>
      </section>

      {/* The Identity Studio's front door. Nothing changes on a click: the
          Studio keeps a draft until the member publishes it. */}
      <Link href="/account/profile" className="surface-card mt-6 flex min-h-touch items-center justify-between gap-4 px-5 py-4">
        <span>
          <span className="block text-base font-semibold tracking-tight">{t('profile.customize')}</span>
          <span className="mt-1 block text-sm text-[var(--text-secondary)]">{t('profile.customize_lead')}</span>
        </span>
        <span aria-hidden="true" className="text-[var(--text-muted)]">
          →
        </span>
      </Link>

      {/* What happened lately, newest first, at the top where it is seen. Kept
          a week (LIVE_FEED_RULES.keepDays), then deleted by the scheduler. */}
      <section className="mt-6">
        <h2 className="text-lg font-semibold tracking-tight">{t('account.activity')}</h2>
        <p className="mt-1 text-xs text-[var(--text-secondary)]">{t('account.activity_week', { days: LIVE_FEED_RULES.keepDays })}</p>
        {activity.length === 0 ? (
          <p className="mt-3 rounded-xl border px-4 py-6 text-center text-sm text-[var(--text-secondary)]">
            {t('account.activity_empty')}
          </p>
        ) : (
          <ul className="mt-3 divide-y rounded-xl border">
            {activity.map((item) => (
              <li key={item.id} className="flex items-baseline justify-between gap-3 p-3 text-sm">
                <span>{t(`activity.${item.kind}` as MessageKey, { place: t('place.bar.everywhere'), ...item.params })}</span>
                <time className="shrink-0 text-xs text-[var(--text-secondary)]" dateTime={item.occurredAt.toISOString()}>
                  {ago(item.occurredAt)}
                </time>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="mt-6">
        <TrustShieldCard shield={shield} t={t} />
      </div>

      {/*
        An unverified account is the one state a member can fix in thirty
        seconds, so it is the first thing offered — above the monitoring
        notice, which is only a matter of waiting.
      */}
      {!shield.emailVerified ? (
        <Link
          href="/verify"
          className="mt-4 flex min-h-touch items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-medium"
          style={{ borderColor: 'var(--color-caution)' }}
        >
          <span>{t('auth.verify.title')}</span>
          <span aria-hidden="true">→</span>
        </Link>
      ) : null}

      {/* Offered only when a code would really be sent; otherwise the
          shortcut below leads to a page that says why it cannot be done. */}
      {shield.emailVerified && !shield.phoneVerified && phoneCheck ? (
        <Link
          href="/account/phone"
          className="mt-4 flex min-h-touch items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-medium"
          style={{ borderColor: 'var(--color-caution)' }}
        >
          <span>{t('phone.banner')}</span>
          <span aria-hidden="true">→</span>
        </Link>
      ) : null}

      {underMonitoring ? (
        <p
          className="mt-4 rounded-xl border px-4 py-3 text-sm"
          style={{ borderColor: 'var(--color-caution)' }}
        >
          {t('auth.monitoring_notice', { hours: NEW_USER_RULES.monitoringWindowHours })}
        </p>
      ) : null}

      <section className="surface-card mt-6 p-5">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-lg font-semibold tracking-tight">{t('tokens.name')}</h2>
          <p className="text-2xl font-semibold tabular-nums">{balance}</p>
        </div>
        <p className="mt-2 text-sm text-[var(--text-secondary)]">{t('tokens.description')}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link href="/account/tokens" className="inline-flex min-h-touch items-center rounded-xl border px-4 py-2 text-sm font-medium">
            {t('tokens.view_history')}
          </Link>
          <Link href="/account/invite" className="inline-flex min-h-touch items-center rounded-xl border px-4 py-2 text-sm font-medium">
            {t('invite.cta')}
          </Link>
        </div>
      </section>

      <section className="mt-8">
        <h2 className="text-lg font-semibold tracking-tight">{t('account.shortcuts')}</h2>
        <ul className="ac-doors mt-3 grid gap-2 sm:grid-cols-2">
          {shortcuts.map((shortcut) => (
            <li key={shortcut.href}>
              <Link
                href={shortcut.href}
                className="surface-card flex min-h-touch items-center gap-3 px-4 py-3 text-sm font-medium"
              >
                <span aria-hidden="true" className="text-[var(--text-muted)]">
                  {shortcut.glyph}
                </span>
                {t(shortcut.labelKey)}
              </Link>
            </li>
          ))}
        </ul>
      </section>

    </AppShell>
  );
}

const SHORTCUTS: Array<{ href: string; labelKey: MessageKey; glyph: string }> = [
  { href: '/mi-negocio', labelKey: 'negocio.title', glyph: '▣' },
  { href: '/mercadito/mine', labelKey: 'mercadito.mine.title', glyph: '▦' },
  { href: '/services/mine', labelKey: 'services.board.mine', glyph: '⚒' },
  { href: '/work/mine', labelKey: 'work.board.mine', glyph: '▤' },
  { href: '/violeta', labelKey: 'nav.violeta', glyph: '✿' },
  { href: '/animals/mine', labelKey: 'animals.mine.title', glyph: '♥' },
  { href: '/sanctuary', labelKey: 'nav.sanctuary', glyph: '✝' },
  { href: '/account/tokens', labelKey: 'nav.tokens', glyph: '◆' },
  { href: '/account/invite', labelKey: 'invite.title', glyph: '✦' },
  { href: '/account/phone', labelKey: 'nav.phone', glyph: '✆' },
  { href: '/settings#notifications', labelKey: 'nav.notifications', glyph: '◔' },
  { href: '/settings#location', labelKey: 'nav.location', glyph: '◎' },
  { href: '/conecta', labelKey: 'connect.title', glyph: '⌁' },
  { href: '/settings#security', labelKey: 'nav.security', glyph: '⛨' },
  { href: '/districts', labelKey: 'nav.districts', glyph: '◫' },
  { href: '/status', labelKey: 'nav.status', glyph: '◈' },
];
