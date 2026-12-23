import { NextResponse } from 'next/server';
import { db } from '@/server/db/client';
import { answerAddress, readRequest } from '@/server/domains/connect/oauth';
import { holdAsked } from '@/server/domains/connect/pending';
import { siteUrl } from '@/server/seo';

export const dynamic = 'force-dynamic';
const SEE_OTHER = 303;

/** An assistant sends its member here. What it asks for is checked and kept, and our own page asks the member. */
export async function GET(request: Request): Promise<NextResponse> {
  const asked = await readRequest(db(), new URL(request.url).searchParams);
  if (!asked) return NextResponse.redirect(`${siteUrl()}/oauth/permiso?no=1`, SEE_OTHER);
  if ('error' in asked) return NextResponse.redirect(answerAddress(asked, { error: asked.error }), SEE_OTHER);
  await holdAsked(asked);
  return NextResponse.redirect(`${siteUrl()}/oauth/permiso`, SEE_OTHER);
}
