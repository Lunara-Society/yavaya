import { getTranslator } from '@/i18n/server';
import { writingWords } from '@/i18n/writing';

export const dynamic = 'force-dynamic';
/** As much as goes in an address without trouble. A fraud is told in its first lines. */
const LONGEST = 1_200;

/**
 * "Compartir → Yavaya", from WhatsApp or from any other app of an Android telephone (manifest.ts): what was shared goes to
 * Roxi as a message that they were sent. It comes in the body and leaves after the "#", which no server sees or writes down.
 */
export async function POST(request: Request) {
  const form = await request.formData().catch(() => null);
  const part = (name: string) => { const value = form?.get(name); return typeof value === 'string' ? value.trim() : ''; };
  const [title, text, url] = [part('title'), part('text'), part('url')];
  // Many apps put the address in the text as well.
  const shared = [text || title, url && !text.includes(url) ? url : ''].filter(Boolean).join(' ').slice(0, LONGEST);
  const { locale } = await getTranslator();
  const said = shared ? `#${new URLSearchParams({ di: `${writingWords(locale).scam.sent} «${shared}»` }).toString()}` : '';
  return new Response(null, { status: 303, headers: { location: `/roxi/chat${said}`, 'cache-control': 'no-store' } });
}
/** Opened by hand, there is nothing to share. */
export const GET = () => new Response(null, { status: 303, headers: { location: '/roxi/chat' } });
