import { NextResponse } from 'next/server';
import { CONNECT_PAGE, CONNECT_SCOPES } from '@/config/connect';
import { issuer } from '@/server/domains/connect/oauth';

export const dynamic = 'force-dynamic';

/** How an assistant is let in (RFC 8414). */
export function GET(): NextResponse {
  const at = issuer();
  return NextResponse.json({
    issuer: at,
    authorization_endpoint: `${at}/oauth/authorize`,
    token_endpoint: `${at}/oauth/token`,
    registration_endpoint: `${at}/oauth/register`,
    revocation_endpoint: `${at}/oauth/revoke`,
    response_types_supported: ['code'],
    grant_types_supported: ['authorization_code', 'refresh_token'],
    code_challenge_methods_supported: ['S256'],
    token_endpoint_auth_methods_supported: ['none'],
    revocation_endpoint_auth_methods_supported: ['none'],
    // Every connection can be renewed; some assistants only trust that when it is named.
    scopes_supported: [...CONNECT_SCOPES, 'offline_access'],
    authorization_response_iss_parameter_supported: true,
    service_documentation: `${at}${CONNECT_PAGE}`,
  });
}
