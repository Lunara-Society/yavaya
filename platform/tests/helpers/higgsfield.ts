export const KEY = 'test-key-id:test-key-secret';
export const HOST = 'https://api.higgsfield.ai/';
export const ORIGINAL = Buffer.from('the original film, byte for byte');

type Call = { method: string; url: string; headers: Headers; body: unknown };
/** Higgsfield's API as their documentation says that it answers. No film is made and nothing is paid. */
export class StandIn {
  calls: Call[] = [];
  usd = '0.40';
  state: Record<string, unknown> = { status: 'queued' };
  /** What the next submissions answer, before they go well. */
  submits: (Response | Error)[] = [];
  readonly known = new Map<string, string>();
  readonly fetch = (async (input: string | URL | Request, init: RequestInit = {}) => {
    const url = String(input);
    this.calls.push({ method: init.method ?? 'GET', url, headers: new Headers(init.headers), body: typeof init.body === 'string' ? JSON.parse(init.body) : init.body });
    if (url.startsWith(`${HOST}estimate/`)) return Response.json({ usd: this.usd });
    if (url === `${HOST}files/generate-upload-url`) return Response.json({ public_url: `https://cdn.test/in/${this.calls.length}`, upload_url: 'https://storage.test/put', upload_headers: { 'x-amz-tagging': 'retention=temporary' } });
    if (url === 'https://storage.test/put') return new Response(null, { status: 200 });
    if (url.startsWith(`${HOST}models/usage`)) return Response.json({ time_series: [{ results: [{ cost: '1.20' }, { cost: '0.30' }] }] });
    if (url.endsWith('/status')) return Response.json({ request_id: 'x', ...this.state });
    if (url.endsWith('/cancel')) return new Response(null, { status: 202 });
    if (url === 'https://cdn.test/out.mp4') return new Response(ORIGINAL, { headers: { 'content-length': String(ORIGINAL.length) } });
    const next = this.submits.shift();
    if (next instanceof Error) throw next;
    if (next) return next;
    const once = new Headers(init.headers).get('idempotency-key')!;
    if (!this.known.has(once)) this.known.set(once, crypto.randomUUID());
    return Response.json({ status: 'queued', request_id: this.known.get(once) }, { headers: { 'x-correlation-id': 'corr-1' } });
  }) as typeof fetch;
  to = (part: string) => this.calls.filter(({ url }) => url.includes(part));
  ordered = () => this.calls.filter(({ method, headers }) => method === 'POST' && headers.has('idempotency-key'));
}
