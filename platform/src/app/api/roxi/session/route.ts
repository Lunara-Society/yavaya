import { fromStoreApp } from '@/server/store-visit';
import { db } from '@/server/db/client';
import { getTranslator } from '@/i18n/server';
import { roxiAvailability, roxiMember } from '@/server/domains/roxi/service';
import type { MessageKey } from '@/i18n';
import { pendingWelcome } from '@/server/domains/roxi/welcome';
import { roxiLabels, roxiPresenceLabels, roxiRefusals, roxiWelcomeLabels } from '@/ui/roxi/labels';
import { roxiReviewOn } from '@/server/domains/roxi/drafts';
import { lookEnabled } from '@/server/domains/platform/looks';
import { json, member } from '../shared';

export const dynamic = 'force-dynamic';

/**
 * Whether Roxi is offered on this page load, and what it needs to start: the
 * member's first name and place for the greeting, and the interface text in
 * the member's language. Signed out, or not configured: `enabled: false`, and
 * the button is a door to /roxi/chat (docs/roxi/WRITING.md). In Google Play's app there is none.
 *
 * `welcome` is present only for the one recipient of a welcome voice note, on
 * a fresh login that has not heard it (src/server/domains/roxi/welcome.ts).
 */
export async function GET() {
  const { locale, t } = await getTranslator();
  // Without an account, or without her voice, her button leads to the page where she is written and talked to, for everybody.
  const door = async () => { const { name, role, open } = roxiLabels(t); return json({ enabled: false, ...((await fromStoreApp()) ? {} : { door: { name, role, open, halo: await lookEnabled(db(), 'roxi_halo') } }) }); };
  const availability = roxiAvailability();
  if (!availability.available) return door();
  const { session } = await member();
  if (!session) return door();
  const who = await roxiMember(db(), session.user.userId, locale);
  if (!who) return json({ enabled: false });
  const pending = await pendingWelcome(db(), { userId: session.user.userId, sessionId: session.sessionId, createdAt: session.createdAt });
  const welcome = pending
    ? {
        delayMs: pending.delayMs,
        text: t(`roxi.welcome.text.${pending.key}.${pending.variant}` as MessageKey),
        labels: roxiWelcomeLabels(t),
      }
    : null;
  // The listing flagship (docs/roxi/FLAGSHIP.md): server drafts, the review card and the receipt. Every route it uses checks again.
  const review = await roxiReviewOn(db(), session.user.userId);
  // Her face: the Halo, or the gold orb while the owner has that look off.
  const halo = await lookEnabled(db(), 'roxi_halo');
  return json({ enabled: true, locale, member: who, labels: { ...roxiLabels(t), ...((await fromStoreApp()) ? { write_instead: '' } : {}) }, refusals: roxiRefusals(), presence: roxiPresenceLabels(t), welcome, review, halo });
}
