import { NextResponse } from 'next/server';
import { db } from '@/server/db/client';
import { getTranslator } from '@/i18n/server';
import { townLights } from '@/server/domains/geography/lights';

export const dynamic = 'force-dynamic';

/** Which towns are lit on the map (domains/geography/lights.ts). The same for everyone, so it may be kept for a minute. */
export async function GET(): Promise<Response> {
  const { locale } = await getTranslator();
  return NextResponse.json({ ok: true, towns: await townLights(db(), locale) }, { headers: { 'Cache-Control': 'public, max-age=60' } });
}
