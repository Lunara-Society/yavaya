import type { Translator } from '@/i18n';
import type { AlertWords } from './phone-alerts';

export const alertWords = (t: Translator): AlertWords => ({
  title: t('alerts.phone.title'), lead: t('alerts.phone.lead'), turn_on: t('alerts.phone.turn_on'), turn_off: t('alerts.phone.turn_off'), wait: t('alerts.phone.wait'), on: t('alerts.phone.on'),
  proof: t('alerts.phone.proof'), blocked: t('alerts.phone.blocked'), install: t('alerts.phone.install'), none: t('alerts.phone.none'), failed: t('alerts.phone.failed'),
});
