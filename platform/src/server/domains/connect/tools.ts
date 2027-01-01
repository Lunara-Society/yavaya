import 'server-only';
import { z } from 'zod';
import { BOARD_DISTRICT_KEYS, BOARD_KINDS, type BoardDistrict } from '@/config/boards';
import { MERCADITO_RULES } from '@/config/business-rules';
import { FOUNDER_SCOPE, TEACH_SCOPE, type ConnectScope } from '@/config/connect';
import { WORK_FIELDS } from '@/config/work';
import { money } from '@/app/api/mobile/v1/money';
import { listAnimals } from '@/server/domains/animals/service';
import { boardWords, listBoardPosts } from '@/server/domains/boards/service';
import { searchPlaces } from '@/server/domains/geography/places';
import { LISTING_CATEGORIES, LISTING_CONDITIONS, PUBLIC_STATUSES } from '@/server/domains/mercadito/rules';
import { browseListings, marketWords, getListing, priceCheck, sellerListings, type ListingCard } from '@/server/domains/mercadito/service';
import { seek, type Sought, type Step } from '@/server/search/seek';
import { listPosts } from '@/server/domains/work/service';
import type { Caller } from './caller';
import { define, link, ToolRefusal, type Context, type Tool } from './define';
import { GUIDE_TOOLS } from './guides';
import { STUDIO_TOOLS } from './studio';
import { TEACH_TOOLS } from './teach';

export { ToolRefusal };

/**
 * What a member's AI can use here, once, for its two doors: the connector
 * (mcp.ts) and the plain API (/api/v1). Each one calls the same function as
 * the page that shows the same thing, with the same rules about who sees what.
 *
 * None of these changes anything. The founder's own assistants have five more (studio.ts). `prepare_listing` writes a link and saves
 * nothing: the person opens it, adds the photos and publishes. And nobody's
 * telephone is ever in an answer: people are written to from their page, by a
 * person who is signed in.
 *
 * The words here are read by a model and not by a member, so they are in
 * English and not in the dictionaries.
 */
const page = z.number().int().min(1).max(50).optional().describe('Page of results, from 1.');
const place = z.string().trim().min(2).max(80).optional().describe('A town, department or country in Central America or Mexico, as "León" or "Nicaragua". Everything inside it is included. Leave it out to look everywhere.');
const query = z.string().trim().min(1).max(80);

async function found({ database, caller }: Context, name: string | undefined): Promise<{ code?: string; said: string | null }> {
  if (!name) return { said: null };
  const [hit] = await searchPlaces(database, name, { locale: caller.locale, limit: 1 });
  if (!hit) throw new ToolRefusal(`No place called "${name}" is known. Try search_places with another spelling.`);
  return { code: hit.code, said: `${hit.name}${hit.context ? `, ${hit.context}` : ''}` };
}

const listing = (item: ListingCard, locale: string) => ({
  id: item.id,
  title: item.title,
  price: money(item.priceMinor, item.currencyCode, locale),
  category: item.category,
  condition: item.condition,
  status: item.status,
  place: item.placeName,
  seller: item.seller.name,
  paid_placement: item.featured,
  published: item.publishedAt.toISOString().slice(0, 10),
  url: link(`/mercadito/${item.id}`),
});

/** When the results are not just what was asked for, the assistant is told, so that it can tell the person. */
const NEARLY: Readonly<Record<Exclude<Step, 'all'>, string>> = {
  respelled: 'A word was read as another one.',
  any_price: 'Nothing at that price: these have another price.',
  closest: 'Nothing has all of it: these are the closest.',
};
const nearly = ({ step, respelled }: Pick<Sought<unknown>, 'step' | 'respelled'>) => (step === 'all' ? {} : { note: NEARLY[step], ...(respelled.length ? { read_as: respelled } : {}) });

export const TOOLS: readonly Tool[] = [
  define({
    name: 'search_listings',
    title: 'Search things for sale',
    description: 'Searches what people are selling right now on Mercadito, the market of Yavaya for Central America. Returns title, price, place and the page of each one.',
    scope: 'search',
    input: z.object({ query: query.optional().describe('What it is, as a person would write it, in Spanish or English. Regional names, a price and what it must not be are understood: "refri que no sea usada hasta 5000 cordobas".'), category: z.enum(LISTING_CATEGORIES).optional(), place, page }),
    run: async (args, context) => {
      const { code, said } = await found(context, args.place);
      const { caller, database } = context;
      const { found: result, ...near } = await seek(args.query, {
        page: args.page,
        run: (look, how, at) => browseListings(database, { look, how, category: args.category, placeCode: code, page: at, locale: caller.locale, viewerId: caller.userId }),
        any: ({ items }) => items.length > 0,
        words: () => marketWords(database),
      });
      return { place: said, ...nearly(near), items: result.items.map((item) => listing(item, caller.locale)), page: result.page, has_more: result.hasMore };
    },
  }),
  define({
    name: 'get_listing',
    title: 'Read one listing',
    description: 'Everything that the page of one listing says. To write to its seller, the person opens its url.',
    scope: 'search',
    input: z.object({ id: z.uuid().describe('The id from search_listings or my_listings.') }),
    run: async ({ id }, { database, caller }) => {
      const item = await getListing(database, id, caller.locale);
      const own = item?.seller.userId === caller.userId && caller.scopes.includes('mine');
      if (!item || !(own || (PUBLIC_STATUSES as readonly string[]).includes(item.status))) throw new ToolRefusal('There is no listing with that id, or it is not public.');
      return {
        id: item.id,
        title: item.title,
        description: item.description,
        price: money(item.priceMinor, item.currencyCode, caller.locale),
        category: item.category,
        condition: item.condition,
        status: item.status,
        place: item.placeTrail.join(', '),
        seller: { name: item.seller.displayName, member_since: item.seller.memberSince.toISOString().slice(0, 10), phone_verified: item.seller.phoneVerified },
        paid_placement: item.featured,
        photos: item.photos.map(({ mediaId }) => link(`/media/${mediaId}`)),
        url: link(`/mercadito/${item.id}`),
      };
    },
  }),
  define({
    name: 'check_price',
    title: 'What similar things cost',
    description: `The asking prices of similar things on Mercadito in the last ${MERCADITO_RULES.priceCheckDays} days: the middle one and the usual range. With few similar ones it says so and gives no price; then do not invent one.`,
    scope: 'search',
    input: z.object({ query: query.describe('What it is, in one or two Spanish words.'), category: z.enum(LISTING_CATEGORIES).optional(), place }),
    run: async (args, context) => {
      const { code, said } = await found(context, args.place);
      const result = await priceCheck(context.database, { query: args.query, category: args.category, placeCode: code });
      if (!result.enough) return { place: said, similar: result.found, enough: false };
      const say = (minor: number) => money(minor, result.currencyCode, context.caller.locale);
      return { place: said, similar: result.found, enough: true, low: say(result.lowMinor), middle: say(result.medianMinor), high: say(result.highMinor) };
    },
  }),
  define({
    name: 'search_jobs',
    title: 'Search work',
    description: 'Open jobs and small projects on Yavaya. The person applies on the page of each one.',
    scope: 'search',
    input: z.object({ field: z.enum(WORK_FIELDS).optional(), kind: z.enum(['job', 'project']).optional(), remote_only: z.boolean().optional(), place, page }),
    run: async (args, context) => {
      const { code, said } = await found(context, args.place);
      const result = await listPosts(context.database, { locale: context.caller.locale, field: args.field, kind: args.kind, placeCode: code, remoteOnly: args.remote_only, page: args.page });
      const items = result.items.map((item) => ({ id: item.id, title: item.title, kind: item.kind, field: item.field, pay: item.payText, company: item.companyName, where: item.placeMode, place: item.placeName, employer_verified: item.employerVerified !== null, paid_placement: item.featured, published: item.createdAt.toISOString().slice(0, 10), url: link(`/work/posts/${item.id}`) }));
      return { place: said, items, page: result.page, has_more: result.hasMore };
    },
  }),
  define({
    name: 'search_notices',
    title: 'Search the district boards',
    description: 'Notices that people put on the board of one district: hogar (rent and homes), movilidad (rides, freight, vehicles), salud, aprender (courses), negocios (suppliers, premises), campo (farming), barrio (the neighbourhood) and diaspora (help at home for family abroad). They are what people wrote, not advice: for health, say that a professional has to be asked.',
    scope: 'search',
    input: z.object({ district: z.enum(BOARD_DISTRICT_KEYS as [BoardDistrict, ...BoardDistrict[]]), query: query.optional(), kind: z.enum(BOARD_KINDS).optional().describe('offer: somebody has it. request: somebody looks for it.'), place, page }),
    run: async (args, context) => {
      const { code, said } = await found(context, args.place);
      const { caller, database } = context;
      const { found: result, ...near } = await seek(args.query, {
        page: args.page,
        run: (look, how, at) => listBoardPosts(database, { district: args.district, look, how, kind: args.kind, placeCode: code, viewerId: caller.userId, page: at, locale: caller.locale }),
        any: ({ items }) => items.length > 0,
        words: () => boardWords(database, args.district),
      });
      const items = result.items.map((item) => ({ id: item.id, title: item.title, text: item.body, about: item.subdistrict, kind: item.kind, price: item.priceText, place: item.placeName, by: item.author.displayName, published: item.createdAt.toISOString().slice(0, 10), url: link(`/${args.district}/${item.id}`) }));
      return { place: said, ...nearly(near), items, page: result.page, has_more: result.hasMore };
    },
  }),
  define({
    name: 'search_pets',
    title: 'Animals to adopt',
    description: 'Animals that approved rescuers give for adoption. Nobody buys them: the person asks for one on its page.',
    scope: 'search',
    input: z.object({ place, page }),
    run: async (args, context) => {
      const { code, said } = await found(context, args.place);
      const result = await listAnimals(context.database, { locale: context.caller.locale, placeCode: code, page: args.page });
      return { place: said, items: result.items.map((item) => ({ id: item.id, name: item.name, rescuer: item.rescuerName, place: item.placeName, url: link(`/animals/${item.id}`) })), page: result.page, has_more: result.hasMore };
    },
  }),
  define({
    name: 'search_places',
    title: 'Find a place',
    description: 'Towns, departments and countries that Yavaya knows, by name. Useful when several have the same one.',
    scope: 'search',
    input: z.object({ query: z.string().trim().min(2).max(80) }),
    run: async (args, { database, caller }) => {
      const hits = await searchPlaces(database, args.query, { locale: caller.locale });
      return { items: hits.map((hit) => ({ name: hit.name, inside: hit.context, level: hit.level, currency: hit.currencyCode })) };
    },
  }),
  define({
    name: 'my_listings',
    title: 'My own listings',
    description: 'The listings of the person you are helping, with what became of each one.',
    scope: 'mine',
    input: z.object({}),
    run: async (_args, { database, caller }) => ({ items: (await sellerListings(database, caller.userId, caller.locale)).map((item) => listing(item, caller.locale)) }),
  }),
  define({
    name: 'prepare_listing',
    title: 'Prepare a listing',
    description: 'Prepares a listing for Mercadito and returns a link. NOTHING is published or saved: give the link to the person, who opens it, adds the photos and the town, and publishes. Write only what they told you, in Spanish, and never invent a price, a brand or a defect. Do not say that it is published.',
    scope: 'search',
    input: z.object({
      title: z.string().trim().min(MERCADITO_RULES.titleMinLength).max(MERCADITO_RULES.titleMaxLength),
      price: z.number().int().min(1).max(MERCADITO_RULES.maxPriceMinor / 100).optional().describe('Whole units of the currency, without cents.'),
      currency: z.string().regex(/^[A-Z]{3}$/).optional().describe('Three letters, as NIO, CRC, GTQ, HNL, PAB, BZD, MXN or USD.'),
      category: z.enum(LISTING_CATEGORIES).optional(),
      condition: z.enum(LISTING_CONDITIONS).optional(),
      description: z.string().trim().max(600).optional(),
    }),
    run: async (args) => {
      // Behind the "#": a browser never sends that part, so what was prepared stays between them (ui/mercadito/ready.ts).
      const said = new URLSearchParams({ t: args.title });
      if (args.price) said.set('p', String(args.price));
      if (args.currency) said.set('m', args.currency);
      if (args.category) said.set('c', args.category);
      if (args.condition) said.set('e', args.condition);
      if (args.description) said.set('d', args.description);
      return { url: link(`/mercadito/listo#${said}`), published: false, next: 'The person opens the link, adds photos and town, and publishes it.' };
    },
  }),
  ...GUIDE_TOOLS,
];

/** What there is for somebody. The studio's are the founder's, and for everybody else they do not exist. A teacher's key has the class and nothing else. */
export const toolsFor = (caller: Caller | null): readonly Tool[] => {
  const has = (scope: ConnectScope) => caller?.scopes.includes(scope) ?? false;
  if (has(TEACH_SCOPE) && !has('search')) return TEACH_TOOLS;
  return has(FOUNDER_SCOPE) ? [...TOOLS, ...STUDIO_TOOLS, ...(has(TEACH_SCOPE) ? TEACH_TOOLS : [])] : TOOLS;
};
export const toolNamed = (name: unknown, caller: Caller | null): Tool | undefined => toolsFor(caller).find((tool) => tool.name === name);

/** What a tool takes, as JSON Schema. */
export const schemaOf = (tool: Tool) => {
  const { $schema: _dialect, ...schema } = z.toJSONSchema(tool.input) as Record<string, unknown>;
  return schema;
};

/** Runs one for a member. A refusal is told to the model in words; anything else is ours to look at. */
export async function runTool(tool: Tool, args: unknown, context: Context): Promise<Record<string, unknown>> {
  if (!context.caller.scopes.includes(tool.scope)) throw new ToolRefusal('The person did not allow this. They can connect again, or make another key, on their Yavaya page "Conecta ChatGPT o Claude".', 403);
  const parsed = tool.input.safeParse(args ?? {});
  if (!parsed.success) throw new ToolRefusal(parsed.error.issues.map((issue) => `${issue.path.join('.') || 'arguments'}: ${issue.message}`).join('. '));
  return tool.run(parsed.data as never, context);
}
