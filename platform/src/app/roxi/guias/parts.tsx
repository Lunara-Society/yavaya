import type { Locale } from '@/i18n/config';
import { guidesContent } from '@/i18n/guides';
import type { FactBlock } from '@/server/domains/roxi/guides/answer';
import { dial } from '@/server/domains/roxi/guides/sum-answer';
import type { GuideGroup, GuideId } from '@/server/domains/roxi/guides/library';

/** One stroke drawing for each shelf, on a 24 by 24 sheet. */
const DRAWINGS: Record<GuideGroup, string> = {
  money: 'M3 7h18v11H3zM3 11h18M7 15h4',
  selling: 'M4 10V20h16V10M3 10l2-6h14l2 6zM9 20v-6h6v6',
  work: 'M3 8h18v12H3zM9 8V5h6v3M3 13h18',
  papers: 'M6 3h9l4 4v14H6zM15 3v4h4M9 12h7M9 16h7',
  home: 'M3 11.5 12 4l9 7.5M6 10v10h12V10M10 20v-5h4v5',
  family: 'M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM16.5 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM2.5 20c0-4 2.5-6 5.5-6s5.5 2 5.5 6M15 15.2c3.4-.7 6.5 1.3 6.5 4.8',
  learning: 'M12 6c-2-1.5-5-2-9-2v14c4 0 7 .5 9 2 2-1.5 5-2 9-2V4c-4 0-7 .5-9 2zM12 6v14',
  words: 'M4 5h16v11H11l-5 4v-4H4zM8 9h8M8 12h5',
  safety: 'M12 3l8 3v6c0 4.5-3.2 7.5-8 9-4.8-1.5-8-4.5-8-9V6zM9 12l2.2 2.2L15.5 10',
  people: 'M3 13l5-5 4 3 4-3 5 5M8 14l3.5 3.5c1 1 2.5-.2 2-1.5M3 13v5h3M21 13v5h-3',
};

export const GroupMark = ({ group }: { group: GuideGroup }) => (
  <svg className="gg-mark" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
    <path d={DRAWINGS[group]} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/** A guide on the shelf: what it is and what it is for. */
export function GuideLink({ id, locale, country }: { id: GuideId; locale: Locale; country?: string }) {
  const { title, line } = guidesContent(locale).guides[id];
  return (
    <a className="gg-link" href={`/roxi/guias/${id}${country ? `?pais=${country}` : ''}`}>
      <b>{title}</b>
      <span>{line}</span>
    </a>
  );
}

/** Matches "www." in "www.mitrab.gob.ni"; rejects "mitrab.gob.ni". Tester: https://regex101.com/?flavor=javascript&regex=%5Ewww%5C. */
const WWW = /^www\./;
const host = (url: string): string => new URL(url).hostname.replace(WWW, '');

/** Prices, telephones and rules of one country, each with where it was read. */
export function Facts({ blocks, locale }: { blocks: readonly FactBlock[]; locale: Locale }) {
  const { ui } = guidesContent(locale);
  return (
    <>
      {blocks.map((block) => (
        <div key={block.title} className="gf">
          <h3>{block.title}</h3>
          {block.phones ? (
            <p className="gf-phones">
              {block.phones.map((phone) => (
                <a key={phone.label} href={phone.link ?? dial(phone.number)}>
                  <span>{phone.label}</span> <b>{phone.number}</b>
                </a>
              ))}
            </p>
          ) : null}
          {block.prices?.length ? (
            <dl className="gf-prices">
              {block.prices.map((price) => <div key={price.label}><dt>{price.label}</dt><dd>{price.amount}</dd></div>)}
            </dl>
          ) : null}
          {block.lines.length === 0 ? null : block.lines.length > 1 ? <ul>{block.lines.map((line) => <li key={line}>{line}</li>)}</ul> : <p>{block.lines[0]}</p>}
          {block.web ? <p><a className="gf-web" href={block.web} rel="noopener">{ui.official}: {host(block.web)}</a></p> : null}
          {block.note ? <p className="gf-note">{block.note}</p> : null}
          {block.sources.length ? (
            <details>
              <summary>{ui.sources}</summary>
              <ul>{block.sources.map((source) => <li key={source}><a href={source} rel="noopener nofollow">{host(source)}</a></li>)}</ul>
            </details>
          ) : null}
        </div>
      ))}
    </>
  );
}
