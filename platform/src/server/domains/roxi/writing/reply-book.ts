import 'server-only';
import { randomUUID } from 'node:crypto';
import { createTranslator, type MessageKey } from '@/i18n';
import { writingWords } from '@/i18n/writing';
import type { Executor } from '@/server/db/client';
import { DomainError } from '@/server/errors';
import { formatLocalPrice } from '@/ui/mercadito/format';
import { businessAvailable, businessSummary, periodOf, recordEntry, type Totals } from '../business';
import { addPerson, fiadoBook, type Balance, type FiadoPerson } from '../fiado';
import { longDay } from '../guides/sum-answer';
import { listen } from '../guides/listen';
import { memberClock } from '../world';
import { moneyOf } from './money';
import type { Noted } from './notebook';
import { HERE, joinLinks, NOTHING, type Reply, type Who } from './reply';
import type { Say } from './talk';

/**
 * The notebook in writing: she says what she understood, and writes it down with a yes. The numbers are the same as on
 * /roxi/negocio and in the app's libreta (business.ts, fiado.ts): she keeps none of her own and adds nothing up by herself.
 */
const PAGE = '/roxi/negocio';
const CENTS = 100;
const DAY_MS = 86_400_000;
const PEOPLE_SHOWN = 12;
/** An id made by the page for one message. Matches "0f8fad5b-d9cb-469f-a165-70867728950e"; rejects "1". Tester: https://regex101.com/?flavor=javascript&flags=i&regex=%5E%5B0-9a-f%5D%7B8%7D-%5B0-9a-f%5D%7B4%7D-%5B0-9a-f%5D%7B4%7D-%5B0-9a-f%5D%7B4%7D-%5B0-9a-f%5D%7B12%7D%24 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** "María" is "Doña María" when there is only one. */
const COURTESY = new Set(['don', 'dona', 'sr', 'sra', 'senor', 'senora', 'la', 'el', 'los', 'las', 'de', 'del', 'nina', 'nino']);
const nameSounds = (name: string): string[] => listen(name).filter(({ letters }) => !COURTESY.has(letters)).map(({ sound }) => sound);
export function peopleCalled(people: readonly FiadoPerson[], name: string): FiadoPerson[] {
  const said = nameSounds(name);
  const whole = said.join(' ');
  const exact = people.filter((person) => nameSounds(person.name).join(' ') === whole);
  if (exact.length || !said.length) return exact;
  return people.filter((person) => { const known = nameSounds(person.name); return known.length > 0 && (said.every((part) => known.includes(part)) || known.every((part) => said.includes(part))); });
}

export async function answerNote(executor: Executor, say: Extract<Say, { do: 'ask_note' | 'note' }> & { country?: string }, who: Who): Promise<Reply> {
  const { locale, place, now, member, turn } = who;
  const { book: words, asked, remind } = writingWords(locale);
  const { noted } = say;
  const page = { label: words.page, href: PAGE };
  if (place !== 'web') return { ...NOTHING, lines: [words.here], links: [{ label: writingWords(locale).ui.title, href: HERE }] };
  if (!member || !businessAvailable()) return { ...NOTHING, lines: [words.account], links: joinLinks(locale) };
  if (say.do === 'ask_note') return { ...NOTHING, lines: [say.again ? asked.again : '', say.what === 'who' ? words.who : noted.note ? words.total : words.amount].filter(Boolean) };

  const t = createTranslator(locale);
  const clock = await memberClock(executor, member.userId, now);
  const currency = moneyOf(noted.currency, clock.currency);
  if (!currency) return { ...NOTHING, lines: [t('roxi.fiado.error.place')], links: [{ label: writingWords(locale).search.account, href: '/account', strong: true }] };
  const money = (value: number) => formatLocalPrice(Math.round(value * CENTS), currency, locale);
  const amount = Number(noted.amount);
  const credit = noted.kind === 'owed_to_me' || noted.kind === 'paid_to_me';
  const known = credit && noted.who ? peopleCalled((await fiadoBook(executor, member.userId)).people, noted.who) : [];
  // Two called María: they say which.
  if (credit && known.length > 1) return { ...NOTHING, lines: [words.which], chips: known.slice(0, 4).map((person) => person.name) };
  const person = known[0];
  const name = person?.name ?? noted.who ?? '';
  const owes = (person?.balances.find((balance) => balance.currency === currency)?.amount ?? 0);
  const after = owes + (noted.kind === 'paid_to_me' ? -amount : amount);

  if (!say.sure) {
    const extra = [noted.note, noted.cost && words.cost(money(Number(noted.cost)))].filter(Boolean).join(', ');
    const line = `${lineOf(noted, name, money(amount), words)}${extra ? ` (${extra})` : ''}${noted.day ? `, ${longDay(noted.day, locale)}` : ''}`;
    const then = !credit ? '' : !person ? words.newName(name) : noted.kind === 'paid_to_me' ? (after > 0 ? words.wouldLeave(name, money(after)) : '') : words.wouldOwe(name, money(after));
    return { ...NOTHING, lines: [words.ask, line, then].filter(Boolean), chips: [remind.yes, remind.no] };
  }
  try {
    const day = noted.day ?? clock.today;
    const note = [!credit && noted.who, noted.note].filter(Boolean).join(': ');
    const personId = credit ? person?.id ?? (await addPerson(executor, member.userId, { name, phone: '' })).id : null;
    await recordEntry(executor, member.userId, { kind: noted.kind, amount: noted.amount, ...(noted.cost ? { cost: noted.cost } : {}), currency, day, note, personId, ...(turn && UUID.test(turn) ? { id: turn } : { id: randomUUID() }) });
    const total = noted.kind === 'sale' && day === clock.today ? (await businessSummary(executor, member.userId, periodOf(clock.today, 'day'))).find((row) => row.currency === currency) : undefined;
    // What they owe is read again after writing: the same message sent twice does not count twice.
    const left = credit ? (await fiadoBook(executor, member.userId)).people.find((one) => one.id === personId)?.balances.find((balance) => balance.currency === currency)?.amount ?? 0 : 0;
    return { ...NOTHING, lines: [words.saved, total ? words.soldToday(money(total.sales)) : credit ? (left > 0 ? words.nowOwes(name, money(left)) : words.settled(name)) : ''].filter(Boolean), links: [page] };
  } catch (error) {
    if (!(error instanceof DomainError)) throw error;
    return { ...NOTHING, lines: [t(error.messageKey as MessageKey, error.details as Record<string, string | number>)], links: [page] };
  }
}

function lineOf(noted: Noted, name: string, amount: string, words: ReturnType<typeof writingWords>['book']): string {
  switch (noted.kind) {
    case 'sale': return words.sale(amount);
    case 'stock': return words.stock(amount);
    case 'expense': return words.expense(amount);
    case 'owed_to_me': return words.owed(name, amount);
    case 'paid_to_me': return words.paid(name, amount);
    case 'i_owe': return noted.who ? words.iOweTo(noted.who, amount) : words.iOwe(amount);
    case 'i_paid': return noted.who ? words.iPaidTo(noted.who, amount) : words.iPaid(amount);
  }
}

export async function answerBook(executor: Executor, say: Extract<Say, { do: 'book' }>, who: Who): Promise<Reply> {
  const { locale, place, now, member } = who;
  const { book: words, ui } = writingWords(locale);
  const page = { label: words.page, href: PAGE };
  if (place !== 'web') return { ...NOTHING, lines: [words.here], links: [{ label: ui.title, href: HERE }] };
  if (!member || !businessAvailable()) return { ...NOTHING, lines: [words.account], links: joinLinks(locale) };
  const money = (value: number, currency: string) => formatLocalPrice(Math.round(value * CENTS), currency, locale);
  const all = (balances: readonly Balance[]) => balances.map((balance) => money(balance.amount, balance.currency)).join(' + ');

  if (say.ask === 'owed') {
    const book = await fiadoBook(executor, member.userId);
    const owing = book.people.map((person) => ({ ...person, balances: person.balances.filter((balance) => balance.amount > 0) })).filter((person) => person.balances.length);
    const row = (person: FiadoPerson) => ({
      label: person.name, amount: all(person.balances),
      // Their own WhatsApp opens with the words written, and they send it. Without a number, they choose who.
      link: { label: words.remind, href: `https://wa.me/${person.phone ?? ''}?text=${encodeURIComponent(words.remindWords(person.name, all(person.balances)))}` },
    });
    if (say.who) {
      const found = peopleCalled(book.people, say.who);
      if (!found.length) return { ...NOTHING, lines: [words.notThere(say.who)], links: [page] };
      const owes = peopleCalled(owing, say.who);
      return owes.length ? { ...NOTHING, lines: owes.length === 1 ? [words.nowOwes(owes[0]!.name, all(owes[0]!.balances))] : [words.owes], rows: owes.map(row), links: [page] } : { ...NOTHING, lines: [words.settled(found[0]!.name)], links: [page] };
    }
    if (!owing.length) return { ...NOTHING, lines: [words.nobodyOwes], links: [page] };
    return { ...NOTHING, lines: [words.owes], rows: owing.slice(0, PEOPLE_SHOWN).map(row), ...(owing.length > 1 ? { small: words.inAll(all(book.owed)) } : {}), links: [page] };
  }

  const { today } = await memberClock(executor, member.userId, now);
  if (say.ask === 'owe') {
    const totals = (await businessSummary(executor, member.userId, periodOf(today, 'day'))).filter((row) => row.iOwe > 0);
    return { ...NOTHING, lines: [totals.length ? words.iOweInAll(totals.map((row) => money(row.iOwe, row.currency)).join(' + ')) : words.iOweNothing], links: [page] };
  }
  const yesterday = new Date(Date.parse(today) - DAY_MS).toISOString().slice(0, 10);
  const totals = await businessSummary(executor, member.userId, say.period === 'yesterday' ? periodOf(yesterday, 'day') : periodOf(today, say.period));
  const moved = totals.filter((row) => row.sales + row.stockBought + row.expenses > 0);
  const others = (['day', 'week', 'month'] as const).filter((period) => period !== say.period).map((period) => words.period[period]);
  if (!moved.length) return { ...NOTHING, lines: [words.empty(words.period[say.period])], chips: say.said ? [] : others, links: [page] };
  const rowsOf = (row: Totals) => [
    { label: words.rows.sales, amount: money(row.sales, row.currency) },
    ...(row.stockBought ? [{ label: words.rows.stock, amount: money(row.stockBought, row.currency) }] : []),
    ...(row.expenses ? [{ label: words.rows.expenses, amount: money(row.expenses, row.currency) }] : []),
    ...(row.costedSales ? [{ label: words.rows.gross, amount: money(row.grossProfitOnCosted, row.currency) }] : []),
    ...(row.stockBought + row.expenses ? [{ label: words.rows.cash, amount: money(row.cashDifference, row.currency) }] : []),
  ];
  return { ...NOTHING, big: true, lines: [words.period[say.period]], rows: moved.flatMap(rowsOf), ...(moved.some((row) => row.stockBought > 0) ? { small: words.notProfit } : {}), chips: others, links: [page] };
}
