import { SOCIAL } from '@/config/social';
import type { Translator } from '@/i18n';
import { Icon } from './icons';
import styles from './whatsapp-channel-link.module.css';

/** A voluntary channel subscription, not a message to customer support. */
export function WhatsAppChannelLink({ t, compact = false }: { t: Translator; compact?: boolean }) {
  return (
    <a className={`${styles.link} ${compact ? styles.compact : ''}`.trim()} href={SOCIAL.whatsappChannel.url} target="_blank" rel="noopener noreferrer">
      <Icon name="megaphone" className={styles.icon} />
      <span className={styles.text}>
        <strong>{t('social.whatsapp_channel.follow')}</strong>
        {compact ? null : <small>{t('social.whatsapp_channel.subtitle')}</small>}
      </span>
      <svg className={styles.arrow} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
        <path d="M7 17 17 7M7 7h10v10" />
      </svg>
    </a>
  );
}
