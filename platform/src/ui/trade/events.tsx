'use client';
import { useEffect } from 'react';

export function TradeVisit({ subject, profile = false }: { subject: string; profile?: boolean }) {
  useEffect(() => {
    if (navigator.doNotTrack === '1') return;
    let visitor: string;
    try {
      const key = 'yv.trade.day';
      const day = new Date().toISOString().slice(0, 10);
      const [prev, code] = (sessionStorage.getItem(key) || '').split('/');
      visitor = prev === day && code ? code : crypto.randomUUID();
      sessionStorage.setItem(key, day + '/' + visitor);
    } catch {
      return;
    }
    function count(kind: string) {
      void fetch('/api/trade', {
        method: 'POST',
        headers: { 'x-yavaya-trade': '1', 'content-type': 'application/json' },
        keepalive: true,
        body: JSON.stringify({ action: 'track', kind, subject, visitor }),
      }).catch(() => {});
    }
    let seen = false;
    function view() {
      if (!seen && document.visibilityState === 'visible') {
        seen = true;
        count(profile ? 'profile' : 'view');
      }
    }
    function tap(e: MouseEvent) {
      if (e.target instanceof Element && e.target.closest('[data-trade-contact]')) count('whatsapp');
    }
    view();
    document.addEventListener('visibilitychange', view);
    if (!profile) document.addEventListener('click', tap, true);
    return () => {
      document.removeEventListener('visibilitychange', view);
      document.removeEventListener('click', tap, true);
    };
  }, [subject, profile]);
  return null;
}
