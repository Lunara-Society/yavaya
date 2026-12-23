import 'server-only';
import { z } from 'zod';
import { FILM_STUDIO_RULES } from '@/config/business-rules';
import { AD_MAKE_KEYS, AD_SECONDS, AD_STYLE_KEYS, type AdMakeKey, type AdStyle } from '@/config/film-plans';
import { MUSE, MUSE_ASPECTS, MUSE_MODE_KEYS, type MuseMode } from '@/config/film-studio';
import { createTranslator, type MessageKey } from '@/i18n';
import { offered, quoteAd } from '@/server/domains/film-studio/ads';
import { library } from '@/server/domains/film-studio/library';
import { confirm, films, quote, refresh, type Film } from '@/server/domains/film-studio/service';
import { isDomainError, toClientError } from '@/server/errors';
import { consumeRateLimit, RATE_LIMITS } from '@/server/security/rate-limit';
import { define, link, ToolRefusal, type Context, type Tool } from './define';

/**
 * Yavaya Studio from the founder's own Claude and ChatGPT, asked for by him on
 * 23 December 2026: "free for me and my Chatgpt and Claude accounts. MCP, API
 * or both". For him alone: `callerOf` takes the permission away from anybody
 * else, and each service below asks again. To the rest these do not exist,
 * since Higgsfield's terms forbid handing its models on through an API.
 *
 * No plan and no credits, but Higgsfield does charge him for each film. So a
 * price comes first, making it needs that same price said back, and only so
 * many are made in a day: a key that somebody stole cannot empty his balance.
 */
const words = createTranslator('en');
const QUOTE_MS = FILM_STUDIO_RULES.quoteMinutes * 60_000;
/** Films in one answer: more would only fill the conversation. */
const SHOWN = 20;

/** What a service refuses is told in words. Anything unexpected goes on to where it is written down. */
async function told<T>(act: () => Promise<T>): Promise<T> {
  try {
    return await act();
  } catch (error) {
    if (!isDomainError(error)) throw error;
    const { messageKey, details } = toClientError(error);
    throw new ToolRefusal(words(messageKey as MessageKey, details as Record<string, string | number>), 409);
  }
}

const me = ({ caller }: Context) => ({ userId: caller.userId, status: 'active' as const });
const NEXT = 'Tell the person the price and what will be made, and wait for their yes. Then call studio_make with this id and this total_usd. Nothing has been made or charged yet.';
const priced = (id: string, usd: number, until: Date | string) => ({ id, total_usd: usd, valid_until: new Date(until).toISOString(), next: NEXT });
const film = (one: Film) => ({
  id: one.id,
  state: one.state,
  about: one.prompt.slice(0, 200),
  engine: one.engine,
  resolution: (one.payload as { resolution?: string }).resolution,
  seconds: one.seconds,
  usd: Number(one.priceUsd),
  ordered: one.createdAt.toISOString(),
  ...(one.failure ? { failure: one.failure.startsWith('film.') ? words(one.failure as MessageKey) : one.failure } : {}),
  ...(one.storageKey ? { url: link(`/estudio/film/${one.id}`) } : {}),
});

export const STUDIO_TOOLS: readonly Tool[] = [
  define({
    name: 'studio_library',
    title: 'Pictures and clips of the studio',
    description: 'The pictures, clips and sounds that the founder keeps in Yavaya Studio, with the ids that studio_price takes. When Roxi appears in a film, use her approved pictures (roxi: true) and never describe her in another way.',
    scope: 'studio',
    input: z.object({}),
    run: async (_args, context) => ({ items: (await library(context.database, context.caller.userId)).map((one) => ({ id: one.id, kind: one.kind, title: one.title, roxi: one.roxi, seconds: one.durationMs ? one.durationMs / 1000 : undefined })), add_more: link('/admin/estudio') }),
  }),
  define({
    name: 'studio_price',
    title: 'Price of a film with Muse Video 2',
    description: `What one film with Muse Video 2 would cost, asked of Higgsfield itself. It makes nothing and charges nothing. Modes: text (only words), image (from pictures), references (pictures, clips and sounds), edit (changes the source clip), extend (goes on from the source clip). ${MUSE.resolution}, with its own sound.`,
    scope: 'studio',
    input: z.object({
      prompt: z.string().trim().min(1).max(MUSE.promptMax),
      mode: z.enum(MUSE_MODE_KEYS as [MuseMode, ...MuseMode[]]).optional().describe('text when it is left out.'),
      seconds: z.number().int().min(MUSE.seconds.least).max(MUSE.seconds.most).optional().describe(`${MUSE.seconds.usual} when it is left out.`),
      aspect: z.enum(MUSE_ASPECTS).optional().describe('9:16, for telephones, when it is left out.'),
      references: z.array(z.uuid()).max(30).optional().describe('Ids from studio_library.'),
      source: z.uuid().optional().describe('The clip to edit or extend, from studio_library.'),
    }),
    run: async (args, context) =>
      told(async () => {
        const { batchId, totalUsd, until } = await quote(context.database, me(context), { mode: args.mode ?? 'text', prompts: [args.prompt], copies: 1, seconds: args.seconds ?? MUSE.seconds.usual, aspect: args.aspect ?? '9:16', source: args.source ?? null, references: args.references ?? [] });
        return priced(batchId, totalUsd, until);
      }),
  }),
  define({
    name: 'studio_price_ad',
    title: 'Price of an ad from a listing',
    description: 'What a vertical video ad of one of the person\'s own open listings would cost, made from its photos. It makes nothing and charges nothing. make is the quality and size: saver is Wan 3.0, muse is Muse Video 2, high is Kling 4.0.',
    scope: 'studio',
    input: z.object({
      listing_id: z.uuid().describe('From my_listings.'),
      scene: z.enum(AD_STYLE_KEYS as [AdStyle, ...AdStyle[]]),
      seconds: z.union(AD_SECONDS.map((one) => z.literal(one)) as unknown as [z.ZodLiteral<6>, z.ZodLiteral<10>, z.ZodLiteral<15>]),
      make: z.enum(AD_MAKE_KEYS as [AdMakeKey, ...AdMakeKey[]]),
    }),
    run: async (args, context) =>
      told(async () => {
        const who = { userId: context.caller.userId, founder: true };
        const id = await quoteAd(context.database, who, { listingId: args.listing_id, style: args.scene, seconds: args.seconds, make: args.make });
        const waiting = await offered(context.database, who, id);
        return priced(id, Number(waiting!.priceUsd), new Date(waiting!.createdAt.getTime() + QUOTE_MS));
      }),
  }),
  define({
    name: 'studio_make',
    title: 'Make the film',
    description: 'Makes a film that was priced, and Higgsfield charges the founder for it. Call it ONLY after the person said yes, in this conversation, to that price. It cannot be undone. It takes some minutes: ask studio_films later.',
    scope: 'studio',
    spends: true,
    input: z.object({ id: z.uuid().describe('From studio_price or studio_price_ad.'), total_usd: z.number().min(0).describe('The price that the person said yes to, exactly as it was given.') }),
    run: async (args, context) =>
      told(async () => {
        const limit = await consumeRateLimit(context.database, RATE_LIMITS.filmByAssistant, context.caller.userId);
        if (!limit.allowed) throw new ToolRefusal(`No more films can be made from an assistant today (${RATE_LIMITS.filmByAssistant.limit} a day). The founder can go on at ${link('/admin/estudio')}.`, 429);
        const made = await confirm(context.database, me(context), { batchId: args.id, totalUsd: args.total_usd });
        return { films: made.map(film), next: 'It takes some minutes. Ask studio_films then.' };
      }),
  }),
  define({
    name: 'studio_films',
    title: 'Films of the studio',
    description: 'The newest films and how each one is going. The url opens for the founder only, signed in to Yavaya in a browser.',
    scope: 'studio',
    input: z.object({}),
    run: async (_args, { database, caller }) =>
      told(async () => {
        await refresh(database);
        return { items: (await films(database, caller.userId)).slice(0, SHOWN).map(film) };
      }),
  }),
];
