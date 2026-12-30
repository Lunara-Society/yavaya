import { howToTeach } from '@/server/domains/roxi/school/how';

export const dynamic = 'force-dynamic';

/** The same words as on /clase, with nothing around them: an assistant that opens a page to read it often gets this whole and a website by halves. */
export function GET(): Response {
  return new Response(howToTeach(), { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=300', 'x-robots-tag': 'noindex' } });
}
