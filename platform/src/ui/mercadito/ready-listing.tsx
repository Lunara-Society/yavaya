'use client';

import { useEffect, useState } from 'react';
import { keepReady, readReady, type ReadyListing } from './ready';

type Labels = { opening: string; empty: string; scratch: string; noPrice: string; publish: string; own: string; free: string; photos: string; no: string };

const named = (names: Record<string, string>, key?: string) => (key && Object.hasOwn(names, key) ? names[key] : undefined);

/** What the link says, shown as the listing it will be, and one button. Nothing leaves the browser from here. */
export function ReadyCard({ labels, categories, conditions }: { labels: Labels; categories: Record<string, string>; conditions: Record<string, string> }) {
  const [listing, setListing] = useState<ReadyListing | null | undefined>(undefined);
  useEffect(() => {
    const read = () => setListing(readReady(window.location.hash));
    read();
    window.addEventListener('hashchange', read);
    return () => window.removeEventListener('hashchange', read);
  }, []);

  if (listing === undefined) return <p role="status">{labels.opening}</p>;
  if (!listing) {
    return (
      <div className="card">
        <p>{labels.empty}</p>
        <a className="btn btn-gold" href="/mercadito/publish">{labels.scratch}</a>
      </div>
    );
  }
  const facts = [named(categories, listing.category), named(conditions, listing.condition)].filter(Boolean).join(' · ');
  return (
    <>
      <article className="card mk-ready">
        <h2>{listing.title}</h2>
        <p className="mk-ready-price">{listing.price ? `${listing.currency ?? ''} ${Number(listing.price).toLocaleString('es-NI')}`.trim() : labels.noPrice}</p>
        {facts ? <p className="hint">{facts}</p> : null}
        {listing.description ? <p className="mk-ready-said">{listing.description}</p> : null}
      </article>
      <ul className="mk-limits-list">
        {[labels.own, labels.photos, labels.free].map((line) => <li key={line}>{line}</li>)}
      </ul>
      <div className="btn-row">
        {/* A whole page load on purpose: the form reads what was kept when it opens. */}
        <a className="btn btn-gold" href="/mercadito/publish" onClick={() => keepReady(window.location.hash)}>{labels.publish}</a>
      </div>
      <p className="hint">{labels.no}</p>
    </>
  );
}
