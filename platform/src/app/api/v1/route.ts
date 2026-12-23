import { NextResponse } from 'next/server';
import { API_PATH, CONNECT_PAGE, MCP_PATH } from '@/config/connect';
import { db } from '@/server/db/client';
import { callerOf } from '@/server/domains/connect/caller';
import { NO_STORE } from '@/server/domains/connect/http';
import { schemaOf, toolsFor } from '@/server/domains/connect/tools';
import { siteUrl } from '@/server/seo';

export const dynamic = 'force-dynamic';

/** What there is, for a program or for whoever writes one. It needs no key: it says nothing about anybody. With one, it lists what that key has. */
export async function GET(request: Request): Promise<NextResponse> {
  const base = siteUrl();
  return NextResponse.json({
    name: 'Yavaya',
    about: `${base}${CONNECT_PAGE}`,
    mcp: `${base}${MCP_PATH}`,
    how: 'POST the arguments as JSON to the url of a tool, with the header Authorization: Bearer <your key>.',
    tools: toolsFor(await callerOf(db(), request.headers)).map((tool) => ({ name: tool.name, url: `${base}${API_PATH}/${tool.name}`, needs: tool.scope, description: tool.description, arguments: schemaOf(tool) })),
  }, { headers: NO_STORE });
}
