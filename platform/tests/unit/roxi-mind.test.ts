import { describe, expect, it } from 'vitest';
import { MIND_RULES } from '@/config/business-rules';
import { accountIn, askMind, keyIn, mostFor, neuronsFor, type Message } from '@/server/domains/roxi/mind/engine';
import { check } from '@/server/domains/roxi/mind/guard';
import { HOW, instructions } from '@/server/domains/roxi/mind/prompt';
import { factsOf } from '@/server/domains/roxi/guides/answer';
import { toSay } from '@/ui/roxi/aloud';
import { NOTHING } from '@/server/domains/roxi/writing/reply';

/** Roxi's brain (docs/roxi/BRAIN.md): what is asked, and what is let through of what comes back. */
const lines = (raw: string, given = '') => { const checked = check(raw, given); return checked && 'lines' in checked ? checked.lines : checked; };

describe('what the brain wrote, before anybody reads it', () => {
  it('takes out what a voice would read aloud: marks, pictures and titles', () => {
    expect(lines('## Arroz con huevo\n\n**Lava** el arroz 🍚.\n* Ponlo a cocer\n• Agrega el huevo')).toEqual(['Arroz con huevo', 'Lava el arroz .', '- Ponlo a cocer', '- Agrega el huevo']);
  });
  it('hands over what the exact part does, and nothing else', () => {
    expect(check('HACER: recuérdame el dentista el martes a las 3', '')).toEqual({ does: 'recuérdame el dentista el martes a las 3' });
    expect(check('→ HACER: busco una cama en León', '')).toEqual({ does: 'busco una cama en León' });
    expect(check('Escribir y explicar no van con HACER: eso lo haces tú.', '')).toBeNull();
    expect(lines('Lo que hay que hacer: una lista.')).toEqual(['Lo que hay que hacer: una lista.']);
  });
  it('never says a telephone or an address that nobody gave it', () => {
    expect(lines('Puedes ir a la oficina. Llama al 2222-3344. O entra a www.mitrab.gob.ni/tramites. Lleva tu contrato.')).toEqual(['Puedes ir a la oficina. Lleva tu contrato.']);
    expect(lines('Llama al 118 ahora. No te quedes solo.')).toEqual(['No te quedes solo.']);
    expect(lines('Escribe a ayuda@empresa.com hoy.')).toBeNull();
    // What was checked, or what they wrote, may be said again.
    expect(lines('Llama al 118. El número es 2222-3344.', 'Policía: 118. 22223344')).toEqual(['Llama al 118. El número es 2222-3344.']);
    expect(lines('Lo ves en yavaya.lat/roxi.')).toEqual(['Lo ves en yavaya.lat/roxi.']);
  });
  it('leaves amounts, years and dates alone', () => {
    const said = 'Con C$ 1,500,000 en 2026 te alcanza. El 25 de diciembre de 2026 son 8500 al mes, o 102,000 al año.';
    expect(lines(said)).toEqual([said]);
  });
  it('a dose is never hers: she says who can help', () => {
    for (const said of ['Toma 500 mg de acetaminofén.', 'Dale dos pastillas cada 8 horas.', 'Puedes tomar una tableta al día.']) expect(check(said, 'me duele la cabeza')).toEqual({ health: true });
    expect(lines('Compra tres pastillas de jabón y 2 libras de arroz.')).toEqual(['Compra tres pastillas de jabón y 2 libras de arroz.']);
    expect(lines('La receta dice: tomar 500 mg.', 'aquí dice 500 mg, ¿qué es?')).toEqual(['La receta dice: tomar 500 mg.']);
  });
  it('is cut where a sentence ends, and an empty answer is no answer', () => {
    const long = lines(Array.from({ length: 80 }, (_, i) => `Esta es la frase número ${i} de una respuesta que no se acaba.`).join(' ')) as string[];
    expect(long.join(' ').length).toBeLessThanOrEqual(1500);
    expect(long.at(-1)).toMatch(/acaba\.$/);
    // The AI ran out of room.
    expect(check('Lava el arroz. Ponlo a cocer con dos tazas de', '', true)).toEqual({ lines: ['Lava el arroz.'] });
    expect(check('  ', '')).toBeNull();
    expect(check('<think>voy a pensar</think>', '')).toBeNull();
  });
});

describe('what the brain is told', () => {
  const now = 'viernes 25 de diciembre de 2026';
  it('knows who she is, what she does not know, and the day', () => {
    const said = instructions({ locale: 'es', now, country: 'ni', guides: [] });
    for (const part of ['Eres Roxi', 'no una persona', 'No tienes internet', 'HACER:', now, 'Nicaragua']) expect(said).toContain(part);
  });
  it('gets the facts that were checked of the guide, and how to help with the others', () => {
    const price = factsOf('papers_passport', 'ni', 'es')[0]!.prices![0]!.amount;
    expect(instructions({ locale: 'es', now, country: 'ni', guides: ['papers_passport'] })).toContain(price);
    expect(instructions({ locale: 'es', now, guides: [], about: 'homework' })).toContain(HOW.homework);
  });
  it('is short: every word is paid with the free day of everybody', () => {
    const most = mostFor([{ role: 'system', content: instructions({ locale: 'es', now, country: 'ni', guides: ['papers_passport', 'storm'], remembers: ['Mi hija se llama Sofía'] }) }, { role: 'user', content: 'a'.repeat(200) }]);
    expect(MIND_RULES.stopAtNeurons / most).toBeGreaterThan(280);
  });
});

describe('the line to the AI', () => {
  const account = '023e105f4ecef8ad9ca31a8372d0c353';
  const key = 'cfut_abcdefghijklmnopqrstuvwxyz0123456789';
  const asked: Message[] = [{ role: 'user', content: 'hola' }];
  const line = (response: Response | (() => Promise<Response>)) => ({ account, key, fetcher: (async () => (typeof response === 'function' ? response() : response)) as unknown as typeof fetch });

  it('finds the account and the key in what was pasted', () => {
    expect(accountIn(`  Account ID: ${account.toUpperCase()} `)).toBe(account);
    expect(accountIn('mi cuenta')).toBeNull();
    expect(keyIn(` ${key}\n`)).toBe(key);
    expect(keyIn('mi clave')).toBeNull();
    // The account in the box of the key is the mistake that anybody makes.
    expect(keyIn(account)).toBeNull();
  });
  it('asks without its long reasoning, with the key in the header and nowhere else', async () => {
    let sent: { url: string; init: RequestInit } | null = null;
    const answer = await askMind({ account, key, fetcher: (async (url: string, init: RequestInit) => { sent = { url, init }; return Response.json({ choices: [{ message: { content: 'Hola' } }], usage: { prompt_tokens: 1000, completion_tokens: 100 } }); }) as unknown as typeof fetch }, asked);
    expect(answer).toEqual({ text: 'Hola', neurons: neuronsFor(1000, 100) });
    expect(sent!.url).toBe(`https://api.cloudflare.com/client/v4/accounts/${account}/ai/v1/chat/completions`);
    expect(new Headers(sent!.init.headers).get('authorization')).toBe(`Bearer ${key}`);
    const body = JSON.parse(String(sent!.init.body)) as Record<string, unknown>;
    expect(body).toMatchObject({ model: MIND_RULES.model, chat_template_kwargs: { enable_thinking: false } });
    expect(String(sent!.init.body)).not.toContain(key);
  });
  it('says why there is no answer, and whether it was free', async () => {
    const why = (response: Response | (() => Promise<Response>)) => askMind(line(response), asked).then(() => null, (error: { why: string; free: boolean }) => [error.why, error.free]);
    expect(await why(new Response('', { status: 401 }))).toEqual(['key', true]);
    expect(await why(new Response('{"errors":[{"code":3036}]}', { status: 429 }))).toEqual(['full', true]);
    expect(await why(new Response('{"errors":[{"code":3040}]}', { status: 429 }))).toEqual(['busy', true]);
    expect(await why(new Response('', { status: 500 }))).toEqual(['busy', true]);
    // It may have been thinking when we stopped waiting.
    expect(await why(async () => { throw new Error('timeout'); })).toEqual(['busy', false]);
  });
  it('counts the most when the answer does not say what it used', async () => {
    expect((await askMind(line(Response.json({ choices: [{ message: { content: 'x' } }] })), asked)).neurons).toBe(mostFor(asked));
  });
});

it('a list is read aloud without its dashes', () => {
  expect(toSay({ ...NOTHING, thought: true, lines: ['Haz esto:', '- Lava el arroz', '- Ponlo a cocer'] }, { locale: 'es' })).toEqual(['Haz esto:', 'Lava el arroz.', 'Ponlo a cocer.']);
});
