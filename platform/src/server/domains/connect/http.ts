import 'server-only';
import { CONNECT_RULES } from '@/config/business-rules';
import { CONNECT_SCOPES, MCP_PATH, TEACH_SCOPE } from '@/config/connect';
import { db } from '@/server/db/client';
import { consumeRateLimit, RATE_LIMITS } from '@/server/security/rate-limit';
import { siteUrl } from '@/server/seo';
import type { Caller } from './caller';
import { runTool, toolNamed, ToolRefusal } from './tools';

/** What the connector's doors share: how much is read, how many times a member may ask, and what a stranger is told. */
export const NO_STORE = { 'Cache-Control': 'no-store' };

/** The body, or null when it is longer than anything we expect. */
export async function readBody(request: Request): Promise<string | null> {
  const text = await request.text();
  return text.length > CONNECT_RULES.bodyMaxBytes ? null : text;
}

/** Tells an assistant where to begin: from here it finds the rest by itself. The connector's address is said back with the capitals that it came with, for a careful assistant compares them. */
export const challenge = (known: boolean, path: string) => `Bearer resource_metadata="${siteUrl()}/.well-known/oauth-protected-resource${path.toLowerCase() === MCP_PATH ? path : MCP_PATH}", scope="${CONNECT_SCOPES.join(' ')}"${known ? ', error="invalid_token"' : ''}`;

/** One question of a member's, counted. */
export async function ask(caller: Caller, name: string, args: unknown): Promise<Record<string, unknown>> {
  const tool = toolNamed(name, caller);
  if (!tool) throw new ToolRefusal('Unknown tool');
  const limit = await consumeRateLimit(db(), tool.scope === TEACH_SCOPE ? RATE_LIMITS.teachCall : RATE_LIMITS.connectCall, caller.userId);
  if (!limit.allowed) throw new ToolRefusal(`Too many questions this hour. Try again in ${Math.ceil(limit.retryAfterSeconds / 60)} minutes.`, 429);
  return runTool(tool, args, { database: db(), caller });
}
