import 'server-only';
import type { MessageKey } from '@/i18n';
import { createTranslator } from '@/i18n';
import { sendPlainEmail } from '@/server/domains/notifications/email/service';

/** What a business is written about its card (docs/PLANS-BUSINESS.md): that it is registered, when it is first charged, each charge, and that one did not go through. In Spanish: it is a plan of Nicaragua. */
export type Mail = 'start' | 'warn' | 'charged' | 'trouble';
export async function mailBusiness(to: string, what: Mail, values: Record<string, string | number>, url: string): Promise<boolean> {
  if (!to) return false;
  const t = createTranslator('es');
  const say = (part: string) => t(`plans.mail.${what}_${part}` as MessageKey, values);
  return sendPlainEmail({ to, subject: say('subject'), text: [say('body'), '', `${t(what === 'trouble' ? 'plans.mail.pay' : 'plans.mail.see')}:`, url, '', t('plans.mail.cancel'), '', t('brand.name')].join('\n') }, 'business plan');
}
