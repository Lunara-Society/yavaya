import { SOCIAL } from '@/config/social';
import type { Translator } from '@/i18n';

/** A voluntary channel subscription, not a message to customer support. */
export function WhatsAppChannelLink({ t, compact = false }: { t: Translator; compact?: boolean }) {
  return (
    <a
      className="btn"
      href={SOCIAL.whatsappChannel.url}
      target="_blank"
      rel="noopener noreferrer"
      style={{ background: '#075e54', color: '#fff', borderColor: '#539e80', marginTop: compact ? 8 : 14, marginBottom: compact ? 10 : 0, maxWidth: '100%', minHeight: 48, padding: '10px 16px', textAlign: 'left' }}
    >
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" style={{ flexShrink: 0 }}>
        <path d="M3 10v4h3l7 4V6L6 10zM8 14l1 5M17 9a4 4 0 0 1 0 6" />
      </svg>
      <span style={{ minWidth: 0, lineHeight: 1.35, overflowWrap: 'anywhere' }}>
        <strong style={{ display: 'block', fontSize: '1rem' }}>{t('social.whatsapp_channel.follow')}</strong>
        {compact ? null : <small style={{ display: 'block', marginTop: 3, fontSize: 'var(--small-print, 0.8rem)', color: '#e4f5ef' }}>{t('social.whatsapp_channel.subtitle')}</small>}
      </span>
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" style={{ flexShrink: 0 }}>
        <path d="M7 17 17 7M7 7h10v10" />
      </svg>
    </a>
  );
}
