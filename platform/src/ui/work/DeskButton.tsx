'use client';

import { useActionState } from 'react';
import { deskAction } from '@/app/work/actions';

type Props = { operation: 'bookmark' | 'save' | 'forget' | 'alerts'; id?: string; label: string; query?: string; enabled?: boolean; watch?: string };

export function DeskButton({ operation, id, label, query, enabled, watch }: Props) {
  const [status, action, pending] = useActionState(deskAction, '');
  return <form className="wk-save" action={action} onSubmit={event => {
    if (operation !== 'save') return;
    const filters = document.querySelector<HTMLFormElement>('form.wk-search');
    const target = event.currentTarget.elements.namedItem('query');
    if (filters && target instanceof HTMLInputElement) {
      const params = new URLSearchParams();
      new FormData(filters).forEach((value,key) => { if (typeof value === 'string' && value) params.set(key,value); });
      if (!params.has('place') && query) params.set('place',new URLSearchParams(query).get('place') || 'all');
      target.value = params.toString();
    }
  }}>
    <input type="hidden" name="operation" value={operation} />
    {id && <input type="hidden" name="id" value={id} />}
    {query !== undefined && <input type="hidden" name="query" value={query} />}
    {watch ? <label className="wk-check"><input type="checkbox" name="enabled" value="1" /> {watch}</label>
      : <input type="hidden" name="enabled" value={enabled ? '1' : '0'} />}
    <button className="btn btn-line" type="submit" disabled={pending} aria-busy={pending}>{label}</button>
    <span className="hint" role="status">{status}</span>
  </form>;
}
