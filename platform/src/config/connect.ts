/**
 * What a member's own AI may do at Yavaya (docs/CONNECT.md). It looks and it
 * prepares. Publishing, paying and writing to somebody are done by the person,
 * on Yavaya, exactly as with Roxi: there is no permission for them to give.
 */
export const CONNECT_SCOPES = ['search', 'mine'] as const;
/**
 * Yavaya Studio, for the founder's own assistants (domains/connect/studio.ts).
 * It is not among the ones above: those are announced to every assistant, and
 * this one is given by the founder himself, on our own pages.
 */
export const FOUNDER_SCOPE = 'studio';
/**
 * Teaching Roxi (docs/roxi/SCHOOL.md): only of the key that the founder makes for a teacher on /admin/maestro. It ends by
 * itself, and it can put lessons in and see nothing of anybody.
 */
export const TEACH_SCOPE = 'teach';
export type ConnectScope = (typeof CONNECT_SCOPES)[number] | typeof FOUNDER_SCOPE | typeof TEACH_SCOPE;

export const MCP_PATH = '/mcp';
export const API_PATH = '/api/v1';
export const CONNECT_PAGE = '/conecta';

export type AssistantHost = 'claude' | 'chatgpt' | 'computer';

/**
 * Where the answer to a sign-in may be sent. Anybody can introduce themselves
 * as "Claude", so the name proves nothing; the address does. Any other program
 * uses a key that the member makes and hands over.
 *
 * Read on 23 December 2026 on claude.com/docs/connectors/building/authentication
 * and developers.openai.com/plugins/build/auth.
 */
const CALLBACKS: ReadonlyArray<{ host: AssistantHost; origin: string; paths: readonly string[] }> = [
  { host: 'claude', origin: 'https://claude.ai', paths: ['/api/mcp/auth_callback'] },
  { host: 'claude', origin: 'https://claude.com', paths: ['/api/mcp/auth_callback'] },
  { host: 'chatgpt', origin: 'https://chatgpt.com', paths: ['/connector_platform_oauth_redirect', '/connector/oauth/'] },
];
/** A program on the member's own computer, as Claude Code: it listens there, on whatever port is free (RFC 8252). */
const LOOPBACK = ['localhost', '127.0.0.1', '[::1]'];

function parse(uri: string): URL | null {
  try {
    const url = new URL(uri);
    return url.hash || url.username || url.password ? null : url;
  } catch {
    return null;
  }
}
const isLoopback = (url: URL) => url.protocol === 'http:' && LOOPBACK.includes(url.hostname);

/** Who would get the answer, or null when it may not be sent there. A path that ends in "/" stands for what is right below it. */
export function hostOf(uri: string): AssistantHost | null {
  const url = parse(uri);
  if (!url) return null;
  if (isLoopback(url)) return 'computer';
  const known = CALLBACKS.find(({ origin, paths }) => origin === url.origin && paths.some((path) => (path.endsWith('/') ? url.pathname.startsWith(path) && !url.pathname.slice(path.length).includes('/') && url.pathname.length > path.length : url.pathname === path)));
  return known?.host ?? null;
}

/** The address has to be one that was given before, letter by letter; on the member's own computer the port may differ. */
export function sameAddress(given: string, registered: string): boolean {
  if (given === registered) return true;
  const [one, other] = [parse(given), parse(registered)];
  return Boolean(one && other && isLoopback(one) && isLoopback(other) && one.hostname === other.hostname && one.pathname === other.pathname && one.search === other.search);
}
