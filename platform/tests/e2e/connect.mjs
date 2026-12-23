/**
 * A member's own AI, whole (docs/CONNECT.md): the official MCP client finds
 * its way in by itself, the member signs in and says yes on a phone, the
 * assistant searches and prepares, and it is disconnected. Once as assistants
 * speak today and once as they spoke before. See README.md.
 *
 *   node tests/e2e/connect.mjs /tmp/connect.json <folder with @modelcontextprotocol/client> /tmp/shots
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const [person, folder, shots] = process.argv.slice(2);
const { chromium, devices } = createRequire(import.meta.url)('playwright');
const from = (name) => import(pathToFileURL(createRequire(path.join(folder, 'x.mjs')).resolve(name)).href);
const { Client, StreamableHTTPClientTransport } = await from('@modelcontextprotocol/client');
const { email, password } = JSON.parse(readFileSync(person, 'utf8'));
const BASE = process.env.BASE ?? 'http://localhost:3000';
const PORT = 3118;

/** The assistant: it remembers what it is given, and listens for the answer on this computer. */
function assistant() {
  const kept = {};
  return {
    kept,
    redirectUrl: `http://localhost:${PORT}/callback`,
    clientMetadata: { client_name: 'Claude', redirect_uris: ['http://localhost/callback'], grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'], token_endpoint_auth_method: 'none' },
    state: () => 'a-state-of-its-own',
    clientInformation: () => kept.client,
    saveClientInformation: (client) => void (kept.client = client),
    tokens: () => kept.tokens,
    saveTokens: (tokens) => void (kept.tokens = tokens),
    redirectToAuthorization: (url) => void (kept.url = url),
    saveCodeVerifier: (verifier) => void (kept.verifier = verifier),
    codeVerifier: () => kept.verifier,
    saveDiscoveryState: (state) => void (kept.discovery = state),
    discoveryState: () => kept.discovery,
  };
}
const answered = () =>
  new Promise((resolve) => {
    const server = createServer((request, response) => {
      // Closed at once, or the browser would answer the next assistant on this line.
      response.writeHead(200, { connection: 'close' }).end('ok');
      if (!request.url.startsWith('/callback')) return;
      server.close();
      resolve(new URL(request.url, `http://localhost:${PORT}`).searchParams);
    }).listen(PORT);
  });

const browser = await chromium.launch();
const phone = await browser.newContext({ ...devices['Pixel 7'], locale: 'es-NI' });
const page = await phone.newPage();
const wrong = [];
page.on('console', (message) => message.type() === 'error' && wrong.push(message.text()));
const wide = async (what) => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${what} fits the phone`);

await page.goto(`${BASE}/conecta`);
await page.getByRole('link', { name: 'Entrar para conectar' }).waitFor();
await page.screenshot({ path: `${shots}/0-stranger.png`, fullPage: true });
await wide('the page for a stranger');

for (const mode of [{ pin: '2026-07-28' }, 'legacy']) {
  const provider = assistant();
  const open = () => new StreamableHTTPClientTransport(new URL(`${BASE}/${process.env.MCP_AS ?? 'mcp'}`), { authProvider: provider });
  const make = () => new Client({ name: 'e2e', version: '1' }, { versionNegotiation: { mode } });
  const first = open();
  await assert.rejects(make().connect(first), (error) => /nauthorized/.test(`${error.name} ${error.message}`));
  assert.ok(provider.kept.url, 'it found by itself where to send its member');

  const answer = answered();
  await page.goto(provider.kept.url.href);
  if (new URL(page.url()).pathname === '/login') {
    await page.fill('input[name="email"]', email);
    await page.fill('input[name="password"]', password);
    await page.click('form:has(input[name="password"]) button[type="submit"]');
  }
  await page.getByRole('heading', { name: 'Un programa en una computadora quiere entrar a Yavaya en tu nombre' }).waitFor();
  await page.screenshot({ path: `${shots}/1-permission.png`, fullPage: true });
  await wide('the permission');
  await page.getByRole('button', { name: 'Sí, permitir' }).click();
  const said = await answer;
  assert.equal(said.get('state'), 'a-state-of-its-own');
  assert.equal(said.get('iss'), BASE);
  await first.finishAuth(said);

  const client = make();
  await client.connect(open());
  assert.match(client.getInstructions(), /Yavaya/);
  const { tools } = await client.listTools();
  assert.ok(tools.length >= 9);
  const call = async (name, args = {}) => (await client.callTool({ name, arguments: args })).structuredContent;
  const { items } = await call('search_listings', { query: 'bicicleta de prueba' });
  assert.ok(items.some((one) => one.title === 'Bicicleta de prueba' && one.url.startsWith(`${BASE}/mercadito/`)));
  assert.ok((await call('my_listings')).items.length >= 1);
  assert.equal((await call('get_listing', { id: items[0].id })).url, items[0].url);
  assert.equal((await client.callTool({ name: 'search_listings', arguments: { page: 0 } })).isError, true);
  const { url } = await call('prepare_listing', { title: 'Mesa de madera', price: 900, currency: 'NIO', category: 'home', condition: 'used' });
  await page.goto(url);
  await page.getByText('Mesa de madera').first().waitFor();

  await page.goto(`${BASE}/conecta`);
  await page.getByText('Un programa en una computadora').first().waitFor();
  await page.screenshot({ path: `${shots}/2-connected.png`, fullPage: true });
  await wide('what is connected');
  await page.getByRole('button', { name: 'Desconectar: Un programa en una computadora' }).click();
  await page.getByText('Todavía nada.').waitFor();
  await assert.rejects(client.listTools({}, { cacheMode: 'refresh' }), undefined, 'disconnected at once');
  console.log(`assistant ${JSON.stringify(mode)}: in, used and out`);
}

await page.getByLabel('Nombre, para reconocerla').fill('Mi asistente');
await page.getByRole('button', { name: 'Crear clave' }).click();
const box = page.getByLabel('Cópiala ahora. No la volveremos a mostrar.');
await box.waitFor();
const key = await box.inputValue();
assert.match(key, /^yvk_/);
await page.screenshot({ path: `${shots}/3-key.png`, fullPage: true });
const ask = (tool, body, token = key) => fetch(`${BASE}/api/v1/${tool}`, { method: 'POST', headers: { authorization: `Bearer ${token}` }, body: JSON.stringify(body) });
assert.equal((await ask('search_listings', { query: 'bicicleta' })).status, 200);
assert.equal((await ask('my_listings', {})).status, 403);
assert.equal((await ask('nada', {})).status, 404);
assert.equal((await ask('search_jobs', {}, 'yvk_not-a-key-of-anybody-at-all')).status, 401);
assert.equal((await fetch(`${BASE}/api/v1`)).status, 200);
// A key opens the connector and not the site: the app's own door does not take it.
assert.equal((await fetch(`${BASE}/api/mobile/v1/mercadito/mine`, { headers: { authorization: `Bearer ${key}` } })).status, 401);
assert.equal((await fetch(`${BASE}/${process.env.MCP_AS ?? 'mcp'}`)).status, 405);
assert.equal((await fetch(`${BASE}/${process.env.MCP_AS ?? 'mcp'}`, { method: 'POST', headers: { origin: 'https://evil.example', authorization: `Bearer ${key}` }, body: '{}' })).status, 403);
await page.reload();
assert.equal(await page.getByText(key).count(), 0);
await page.getByRole('button', { name: 'Borrar: Mi asistente' }).click();
await page.getByText('Mi asistente', { exact: true }).waitFor({ state: 'detached' });
assert.equal((await ask('search_jobs', {})).status, 401);

await page.goto(`${BASE}/oauth/authorize?client_id=x&redirect_uri=https://evil.example/`);
assert.equal(new URL(page.url()).origin, BASE);
await page.getByRole('heading', { name: 'Este permiso ya no está' }).waitFor();
assert.deepEqual(wrong, []);
await browser.close();
console.log('connect: all good');
