import { NextResponse } from 'next/server';
import { CONNECT_PAGE, CONNECT_SCOPES, MCP_PATH } from '@/config/connect';
import { issuer, resource } from '@/server/domains/connect/oauth';

// The address is the live one, not the build machine's.
export const dynamic = 'force-dynamic';

/** Says who lets assistants into the connector (RFC 9728). At the root and at the connector's own path: assistants look in either. */
export async function GET(_request: Request, { params }: { params: Promise<{ path?: string[] }> }): Promise<NextResponse> {
  const { path } = await params;
  if (path && `/${path.join('/')}` !== MCP_PATH) return new NextResponse(null, { status: 404 });
  return NextResponse.json({ resource: resource(), authorization_servers: [issuer()], scopes_supported: CONNECT_SCOPES, bearer_methods_supported: ['header'], resource_name: 'Yavaya', resource_documentation: `${issuer()}${CONNECT_PAGE}` });
}
