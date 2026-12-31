import { NextResponse, type NextRequest } from 'next/server';
import { fromStoreApp } from '@/server/store-visit';
import { whereTo } from '@/ui/plaza/ask';

/** The box of the home page. A plain form that arrives here and is sent on, so that it works before any script does, and without one. */
export async function GET(request: NextRequest): Promise<NextResponse> {
  const said = request.nextUrl.searchParams.get('q') ?? '';
  const to = whereTo(said, { talk: !(await fromStoreApp()) });
  // Relative on purpose: behind the host's proxy the address of this server is not the one people see.
  return new NextResponse(null, { status: 303, headers: { Location: to, 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });
}
