/**
 * "Encuentro seguro" in the app (platform docs/roxi/ROADMAP.md, item 4).
 *
 * Before meeting someone from Mercadito, the member tells one person they
 * trust when and where. The plan stays on the phone: it is written into the
 * member's own WhatsApp message, and kept here only so the app can ask
 * afterwards how it went. The server keeps who the trusted contact is
 * (platform api/mobile/v1/trusted-contact), nothing about the meeting.
 */

export type Contact = { name: string; phone: string };

export type Role = 'buyer' | 'seller';

export type Plan = { title: string; role: Role; when: string; where: string; contact: Contact; savedAt: number };

/** Where the open plan is kept on the phone (expo-secure-store keys allow letters, digits, ".", "-" and "_"). */
export const PLAN_KEY = 'yavaya.meet.plan';

/** How long after telling their contact the app keeps asking how it went: a meeting is the same day. */
const OPEN_HOURS = 12;
const MS_PER_HOUR = 3_600_000;

const isText = (value: unknown): value is string => typeof value === 'string' && value.length > 0;

/** The trusted contact from the server's reply, or null when there is none. */
export function readContact(body: unknown): Contact | null {
  const contact = ((body ?? {}) as { contact?: { name?: unknown; phone?: unknown } | null }).contact;
  return contact && isText(contact.name) && isText(contact.phone) ? { name: contact.name, phone: contact.phone } : null;
}

/** A plan kept on the phone, or null when there is none or it cannot be read. */
export function readPlan(text: string | null): Plan | null {
  if (!text) return null;
  try {
    const plan = JSON.parse(text) as Partial<Plan>;
    const contact = plan.contact;
    if (!isText(plan.title) || (plan.role !== 'buyer' && plan.role !== 'seller') || typeof plan.savedAt !== 'number') return null;
    if (!contact || !isText(contact.name) || !isText(contact.phone)) return null;
    return { title: plan.title, role: plan.role, when: plan.when ?? '', where: plan.where ?? '', contact, savedAt: plan.savedAt };
  } catch {
    return null;
  }
}

/** Whether the app should still ask how the meeting went. */
export function planOpen(plan: Plan | null, now: number): plan is Plan {
  return plan !== null && now >= plan.savedAt && now - plan.savedAt < OPEN_HOURS * MS_PER_HOUR;
}

/** A WhatsApp message to the contact's own number, the words already written; the member sends it. */
export function messageLink(contact: Contact, words: string): string {
  return `https://wa.me/${contact.phone}?text=${encodeURIComponent(words)}`;
}

/** A call to the contact, for when something is wrong. */
export function callLink(contact: Contact): string {
  return `tel:+${contact.phone}`;
}
