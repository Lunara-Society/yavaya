import { NextResponse } from 'next/server';
import { CONNECT_PAGE, CONNECT_SCOPES, MCP_PATH } from '@/config/connect';
import { issuer, resource } from '@/server/domains/connect/oauth';

// The address is the live one, not the build machine's.
export const dynamic = 'force-dynamic';

/** Says who lets assistants into the connector (RFC 9728). At the root and at the connector's own path: assistants look in either. */
export async function GET(_request: Request, { params }: { params: Promise<{ path?: string[] }> }): Promise<NextResponse> {
  const { path } = await params;
  const asked = path && `/${path.join('/')}`;
  if (asked && asked.toLowerCase() !== MCP_PATH) return new NextResponse(null, { status: 404 });
  // Named as it was asked for, capitals and all: a careful assistant compares it with the address that it was given.
  return NextResponse.json({ resource: asked ? `${issuer()}${asked}` : resource(), authorization_servers: [issuer()], scopes_supported: CONNECT_SCOPES, bearer_methods_supported: ['header'], resource_name: 'Yavaya', resource_documentation: `${issuer()}${CONNECT_PAGE}` });
}
