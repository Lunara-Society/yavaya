'use client';

import { useEffect, useState } from 'react';
import { phoneState, turnOff, turnOn, type PhoneState } from './phone';
import './phone-alerts.css';

export type AlertWords = Record<'title' | 'lead' | 'turn_on' | 'turn_off' | 'wait' | 'on' | 'proof' | 'blocked' | 'install' | 'none' | 'failed', string>;

const Bell = () => <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15zM10 21h4" /></svg>;

/**
 * "Avisarme en este teléfono." `brief`: only the button, under an answer of Roxi's; it is not there when the telephone
 * already rings, or cannot.
 */
export function PhoneAlerts({ words, brief = false }: { words: AlertWords; brief?: boolean }) {
  const [state, setState] = useState<PhoneState | null>(null);
  const [busy, setBusy] = useState(false);
  const [news, setNews] = useState<'proof' | 'failed' | null>(null);
  useEffect(() => { let here = true; phoneState().then((now) => { if (here) setState(now); }).catch(() => { if (here) setState('off'); }); return () => { here = false; }; }, []);
  if (!state || (brief && (state === 'none' || (state === 'on' && !news)))) return null;
  const press = async () => {
    setBusy(true);
    setNews(null);
    try {
      if (state === 'on') { await turnOff(); setState('off'); } else { const now = await turnOn(); setState(now.state); if (now.state === 'on') setNews('proof'); }
    } catch { setNews('failed'); }
    setBusy(false);
  };
  const says = news === 'failed' ? words.failed : state === 'on' ? `${words.on}${news ? ` ${words.proof}` : ''}` : state === 'off' ? '' : words[state];
  return (
    <div className={brief ? 'pa is-brief' : 'pa'}>
      {brief ? null : <><h3>{words.title}</h3><p>{words.lead}</p></>}
      {state === 'off' || state === 'blocked' || (state === 'on' && !brief) ? <button type="button" className={state === 'on' ? 'pa-off' : 'pa-on'} disabled={busy} onClick={() => void press()}>{state === 'on' ? null : <Bell />}{busy ? words.wait : state === 'on' ? words.turn_off : words.turn_on}</button> : null}
      <p role="status" className="pa-says">{says}</p>
    </div>
  );
}
