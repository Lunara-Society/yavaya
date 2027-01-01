import 'server-only';
import type { MessageKey, Translator } from '@/i18n';
import { BOARD_DISTRICTS, type BoardDistrict } from '@/config/boards';
import type { Executor } from '@/server/db/client';
import { listAnimals } from '@/server/domains/animals/service';
import { allBoardWords, listBoardPosts } from '@/server/domains/boards/service';
import { subtreeIds } from '@/server/domains/geography/service';
import { browseStores } from '@/server/domains/go/service';
import { browseListings, marketWords } from '@/server/domains/mercadito/service';
import { listBoard } from '@/server/domains/services/service';
import { listPosts, workWords } from '@/server/domains/work/service';
import { isFor, type How } from '@/server/search/fit';
import { seek, type Respelled, type Step } from '@/server/search/seek';
import { mainOf, type Look } from '@/server/search/understand';
import { formatPrice } from '@/ui/mercadito/format';

/**
 * One look through every part of Yavaya that has something published for whoever is asking (docs/SEARCH.md, "Everywhere at
 * once"): for the one box of the home page, so that nobody has to know first which district has what.
 *
 * It asks each district's own list, with its own rules about who may see what: a request for help in Servicios says where
 * somebody lives, so only members find it; what is told in Comunidad is not searched at all, because people write there about
 * themselves. The steps are the ones of every search here (seek.ts), taken by all the districts together: while one of them has
 * exactly what was asked for, the others do not offer something that is only like it.
 */
export type FoundThing = { title: string; detail: string; href: string; image?: string };
/** `house`: whose it is, by its key in the street (ui/plaza/houses.ts). `see`: the same search, in its own page. */
export type FoundIn = { house: FoundHouse; things: FoundThing[]; more: boolean; see: string };
export type FoundHouse = 'mercadito' | 'services' | 'work' | 'yavayago' | 'animals' | BoardDistrict;
export type Everywhere = {
  found: FoundIn[];
  step: Step;
  respelled: readonly Respelled[];
  /** There was nothing in the place they chose, and this is from other places. */
  elsewhere: boolean;
};

/** As many as fit on a telephone without covering what comes after. */
const [EACH, DISTRICTS] = [3, 5];

const photo = (id: string | null | undefined): { image: string } | object => (id ? { image: `/media/${id}` } : {});
const line = (...parts: Array<string | null | undefined>): string => parts.filter(Boolean).join(' · ');

const workThing = (post: Awaited<ReturnType<typeof listPosts>>['items'][number]): FoundThing => ({ title: post.title, detail: line(post.payText, post.placeName, post.companyName ?? post.employerName), href: `/work/posts/${post.id}` });

/** The same thing published twice is one thing here. */
const things = <T,>(items: readonly T[], as: (item: T) => FoundThing): FoundThing[] => [...new Map(items.map(as).reverse().map((thing) => [`${thing.title}|${thing.detail}`, thing])).values()].reverse().slice(0, EACH);
type Asking = { t: Translator; locale: string; /** The member who asks, or nobody. */ viewerId: string | null; /** The place they chose at the top of the page. */ placeCode?: string; query: string; /** There is a page for just this: nothing that is only like it is wanted beside it. */ exactly?: boolean; /** They said which: "trabajo en casa" is no house. */ only?: 'work' | 'animals' };

async function through(executor: Executor, { t, locale, viewerId, placeCode, query, only }: Asking, look: Look, how: How): Promise<FoundIn[]> {
  const q = encodeURIComponent(query);
  const has = (title: string, text: string, place?: string) => isFor(look, { title, text, place });
  const [market, work, boards, shops, animals, requests] = await Promise.all([
    only ? null : browseListings(executor, { look, how, placeCode, locale, viewerId }),
    only === 'animals' ? null : listPosts(executor, { look, how, placeCode, locale, viewerId }),
    only ? null : listBoardPosts(executor, { look, how, placeCode, locale, viewerId }),
    // Few, and with no words of their own in the database: they are read whole and compared here.
    only ? [] : subtreeIdsOf(executor, placeCode).then((locationIds) => (locationIds?.length === 0 ? [] : browseStores(executor, { locationIds }))),
    only === 'work' ? null : listAnimals(executor, { locale, placeCode }),
    viewerId && !only ? listBoard(executor, { viewerId, locale }) : null,
  ]);
  const name = (key: string) => t(key as MessageKey);
  const open = shops.filter((shop) => has(shop.name, line(shop.about, name(`go.category.${shop.category}`)), shop.placeName));
  const home = (animals?.items ?? []).filter((animal) => has(animal.name, name(`animals.species.${animal.species}`), animal.placeName));
  // A request has no search of its own, so the place is compared by its name, as it is written on it.
  const asked = (requests?.items ?? []).filter((request) => has(request.title, line(request.body, name(`services.category.${request.category}`)), request.placeName));
  const all: FoundIn[] = [
    { house: 'mercadito', see: `/mercadito?q=${q}`, more: (market?.items.length ?? 0) > EACH, things: things(market?.items ?? [], (item) => ({ title: item.title, detail: line(formatPrice(item.priceMinor, item.currencyCode, locale), item.placeName), href: `/mercadito/${item.id}`, ...photo(item.coverMediaId) })) },
    { house: 'work', see: `/work?q=${q}`, more: (work?.items.length ?? 0) > EACH, things: things(work?.items ?? [], workThing) },
    { house: 'services', see: '/services', more: asked.length > EACH, things: things(asked, (request) => ({ title: request.title, detail: line(name(`services.category.${request.category}`), request.placeName), href: `/services/requests/${request.id}` })) },
    { house: 'yavayago', see: '/yavayago', more: open.length > EACH, things: things(open, (shop) => ({ title: shop.name, detail: line(name(`go.category.${shop.category}`), shop.placeName, name(shop.isOpen ? 'roxi.result.open' : 'roxi.result.closed')), href: `/yavayago/stores/${shop.id}` })) },
    { house: 'animals', see: '/animals', more: home.length > EACH, things: things(home, (animal) => ({ title: animal.name, detail: line(name(`animals.species.${animal.species}`), animal.placeName), href: `/animals/${animal.id}`, ...photo(animal.photoId) })) },
  ];
  const onBoards = boards?.items ?? [];
  for (const district of new Set(onBoards.map((post) => post.district))) {
    const posts = onBoards.filter((post) => post.district === district);
    const { slug } = BOARD_DISTRICTS[district];
    all.push({ house: district, see: `/${slug}?q=${q}`, more: posts.length > EACH, things: things(posts, (post) => ({ title: post.title, detail: line(name(`board.kind.${post.kind}`), post.priceText, post.placeName), href: `/${slug}/${post.id}`, ...photo(post.photoIds[0]) })) });
  }
  return all.filter(({ things: some }) => some.length > 0);
}
const subtreeIdsOf = async (executor: Executor, code: string | undefined): Promise<string[] | null> => (code ? subtreeIds(executor, code) : null);

export async function lookEverywhere(executor: Executor, asking: Asking): Promise<Everywhere> {
  const nothing: Everywhere = { found: [], step: 'all', respelled: [], elsewhere: false };
  const run = (at: Asking) => seek(at.query, {
    // A search that holds no word at all ("?", "de") would bring everything that there is.
    run: async (look, how) => (look && mainOf(look) ? through(executor, at, look, how) : []),
    any: (found) => found.length > 0,
    words: async () => (await Promise.all([marketWords(executor), workWords(executor), allBoardWords(executor)])).flat(),
    last: at.exactly ? 'all' : 'closest',
  });
  let [{ found, step, respelled }, elsewhere] = [await run(asking), false];
  if (!found.length && asking.placeCode) { ({ found, step, respelled } = await run({ ...asking, placeCode: undefined })); elsewhere = found.length > 0; }
  return found.length ? { found: found.slice(0, DISTRICTS), step, respelled, elsewhere } : nothing;
}

/** "Busco trabajo", and nothing else: the newest there is, where they are looking first. */
export async function newest(executor: Executor, house: 'work', { locale, viewerId, placeCode }: Omit<Asking, 'query' | 'exactly'>): Promise<Everywhere> {
  const look = async (code: string | undefined): Promise<FoundIn[]> => {
    const { items } = await listPosts(executor, { placeCode: code, locale, viewerId });
    return items.length ? [{ house, see: '/work', more: items.length > EACH, things: things(items, workThing) }] : [];
  };
  const near = await look(placeCode);
  if (near.length || !placeCode) return { found: near, step: 'all', respelled: [], elsewhere: false };
  const far = await look(undefined);
  return { found: far, step: 'all', respelled: [], elsewhere: far.length > 0 };
}
