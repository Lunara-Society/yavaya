import Link from 'next/link';
import { SEARCH_RULES } from '@/config/business-rules';
import type { MessageKey, Translator } from '@/i18n';
import type { Locale } from '@/i18n/config';
import type { Respelled, Step } from '@/server/search/seek';
import type { Look, Part } from '@/server/search/understand';
import { formatLocalPrice, intlLocale } from '@/ui/mercadito/format';
import './note.css';

/**
 * What a search understood, said before its results: each limit can be taken off with a touch, and what is only close is never
 * shown as if it were what they asked for (docs/SEARCH.md).
 */
export function SearchNote({ look, step, respelled, any, href, t, locale, prices = true }: {
  look?: Look;
  step: Step;
  respelled: readonly Respelled[];
  /** Whether something was found. */
  any: boolean;
  /** The page with another search. */
  href: (query: string | undefined) => string;
  t: Translator;
  locale: Locale;
  /** On the boards a price is free text, and none is compared. */
  prices?: boolean;
}) {
  if (!look) return null;
  const amount = (value: number | undefined): string =>
    value === undefined ? '' : look.coin && look.coin !== '$' ? formatLocalPrice(Math.round(value * 100), look.coin, locale) : `${look.coin ?? ''}${new Intl.NumberFormat(intlLocale(locale)).format(value)}`;
  const say = ({ kind, what }: Part): string => t(`search.note.${kind}` as MessageKey, { price: amount(kind === 'most' ? look.most : look.least), least: amount(look.least), most: amount(look.most), what: what ?? '' });
  const isPrice = ({ kind }: Part): boolean => kind !== 'without';
  const parts = look.parts.filter((part) => prices || !isPrice(part));
  const unread = !prices && look.parts.some(isPrice);
  const names = [...new Set(look.groups.flatMap(({ others }) => others[locale === 'en' ? 'en' : 'es']))].slice(0, SEARCH_RULES.namesShown);
  const near = any && step !== 'all' && step !== 'respelled' ? t(`search.note.${step}` as MessageKey) : null;
  if (!parts.length && !unread && !near && !respelled.length && !(any && names.length)) return null;
  return (
    <div className="sn" aria-live="polite">
      {parts.length ? (
        <ul className="sn-parts" aria-label={t('search.note.label')}>
          {parts.map((part) => (
            <li key={`${part.kind}${part.what ?? ''}`}>
              <Link className="sn-part" href={href(part.rest || undefined)} aria-label={t('search.note.remove', { what: say(part) })} rel="nofollow">
                {say(part)} <span aria-hidden="true">✕</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
      {respelled.map(({ from, to }) => <p key={from}>{t('search.note.respelled', { from, to })}</p>)}
      {near ? <p>{near}</p> : null}
      {unread ? <p>{t('search.note.no_prices')}</p> : null}
      {any && names.length && step === 'all' ? <p className="sn-also">{t('search.note.also', { names: names.join(', ') })}</p> : null}
    </div>
  );
}
