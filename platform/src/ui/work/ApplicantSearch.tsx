'use client';

import { useState } from 'react';
const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export function ApplicantSearch({ label }: { label: string }) {
  const [count, setCount] = useState<number | null>(null);
  return <label className="wk-applicants">{label}
    <input type="search" autoComplete="off" maxLength={100} onChange={event => {
      const words = fold(event.currentTarget.value).trim().split(/\s+/);
      let shown = 0;
      event.currentTarget.closest('#applications')?.querySelectorAll<HTMLElement>('.sv-response').forEach(card => {
        const text = fold(card.querySelector('.sv-provider')?.textContent || '');
        card.hidden = !words.every(word => text.includes(word));
        if (!card.hidden) shown++;
      });
      setCount(shown);
    }} />
    <output aria-live="polite">{count}</output>
  </label>;
}
