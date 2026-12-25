import { MIND_RULES } from '@/config/business-rules';

/**
 * The line to the free AI (docs/roxi/BRAIN.md). It speaks the common language of chat models, so another provider, or a
 * machine of our own, is another address and nothing else. It keeps nothing and writes no question in a log.
 */
export type Line = { readonly account: string; readonly key: string; readonly fetcher: typeof fetch; /** Instead of the provider's: `ROXI_MIND_URL`. */ readonly url?: string };
export type Part = { type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string } };
export type Message = { role: 'system' | 'user' | 'assistant'; content: string | Part[] };
export type Answer = { text: string; neurons: number; /** There was no more room, and it stops in the middle. */ cut?: true };

/** Why there is no answer. `key`: it is not taken; `full`: the free day is over there; `busy`: worth trying again. */
export type Trouble = 'key' | 'full' | 'busy';
export class MindError extends Error {
  constructor(readonly why: Trouble, /** Nothing was computed, so nothing was used. */ readonly free: boolean) { super(`roxi.mind.${why}`); }
}

/** "9f3c…" of 32 letters and digits. Matches "023e105f4ecef8ad9ca31a8372d0c353"; rejects "023e". Tester: https://regex101.com/?flavor=javascript&flags=i&regex=%5B0-9a-f%5D%7B32%7D */
const ACCOUNT = /[0-9a-f]{32}/i;
/** The key as the provider writes it. Matches "cfut_a1B2…" and forty letters, digits, "-" or "_"; rejects "mi clave". Tester: https://regex101.com/?flavor=javascript&regex=%5E%5B%5Cw-%5D%7B30%2C200%7D%24 */
const KEY = /^[\w-]{30,200}$/;
export const accountIn = (raw: string | undefined | null): string | null => raw?.match(ACCOUNT)?.[0]?.toLowerCase() ?? null;
export const keyIn = (raw: string | undefined | null): string | null => { const said = raw?.trim() ?? ''; return KEY.test(said) && !/^[0-9a-f]{32}$/i.test(said) ? said : null; };

const MILLION = 1_000_000;
export const neuronsFor = (tokensIn: number, tokensOut: number): number => Math.ceil((tokensIn * MIND_RULES.neuronsPerMillion.in + tokensOut * MIND_RULES.neuronsPerMillion.out) / MILLION);
/** Spanish takes about four letters for a token; counted with three, the reservation is never short. */
const LETTERS_A_TOKEN = 3;
/** The most that asking this can use. */
export function mostFor(messages: readonly Message[]): number {
  let letters = 0;
  let photos = 0;
  for (const { content } of messages) for (const part of typeof content === 'string' ? [{ type: 'text' as const, text: content }] : content) if (part.type === 'text') letters += part.text.length; else photos += 1;
  return neuronsFor(letters / LETTERS_A_TOKEN + photos * MIND_RULES.photoTokens, MIND_RULES.answerTokens);
}

type Said = { choices?: Array<{ message?: { content?: unknown }; finish_reason?: string }>; usage?: { prompt_tokens?: number; completion_tokens?: number } };

export async function askMind(line: Line, messages: readonly Message[]): Promise<Answer> {
  let response: Response;
  try {
    response = await line.fetcher(line.url ?? `https://api.cloudflare.com/client/v4/accounts/${line.account}/ai/v1/chat/completions`, {
      method: 'POST', headers: { authorization: `Bearer ${line.key}`, 'content-type': 'application/json' }, signal: AbortSignal.timeout(MIND_RULES.timeoutMs), cache: 'no-store',
      // Without its long reasoning: it would use most of the free day, and the person is waiting.
      body: JSON.stringify({ model: MIND_RULES.model, messages, max_completion_tokens: MIND_RULES.answerTokens, max_tokens: MIND_RULES.answerTokens, temperature: 0.4, chat_template_kwargs: { enable_thinking: false } }),
    });
  } catch {
    // It may have been thinking when we stopped waiting: what was reserved stays used.
    throw new MindError('busy', false);
  }
  if (response.status === 401 || response.status === 403 || response.status === 404) throw new MindError('key', true);
  if (response.status === 429) throw new MindError((await response.text().catch(() => '')).includes('3036') ? 'full' : 'busy', true);
  if (!response.ok) throw new MindError('busy', true);
  const body = (await response.json().catch(() => null)) as (Said & { result?: Said }) | null;
  const said = body?.result ?? body;
  const text = said?.choices?.[0]?.message?.content;
  const { prompt_tokens: tokensIn, completion_tokens: tokensOut } = said?.usage ?? {};
  // An answer that does not say what it used is counted as the most it could be.
  const neurons = typeof tokensIn === 'number' && typeof tokensOut === 'number' ? neuronsFor(tokensIn, tokensOut) : mostFor(messages);
  return { text: typeof text === 'string' ? text : '', neurons, ...(said?.choices?.[0]?.finish_reason === 'length' ? { cut: true as const } : {}) };
}
