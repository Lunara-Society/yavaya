'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { recognitionCtor, type Recognition } from '@/ui/components/hearing';

/** The Spanish of each country, as Chrome names them. */
const TAGS: Readonly<Record<string, string>> = { ni: 'es-NI', gt: 'es-GT', sv: 'es-SV', hn: 'es-HN', cr: 'es-CR', pa: 'es-PA', mx: 'es-MX' };
export type Trouble = 'blocked' | 'unheard';

/** Android gives the same words again, longer each time: "quiero", "quiero vender". Only what is new is added. */
export function joined(parts: readonly string[]): string {
  return parts.map((part) => part.trim()).filter(Boolean).reduce((all, part) => {
    if (part.toLowerCase().startsWith(all.toLowerCase())) return part;
    return all.toLowerCase().endsWith(part.toLowerCase()) ? all : `${all} ${part}`;
  }, '');
}

/** Listens to one thing at a time, and hands it over when they stop talking. */
export function useListening({ locale, country, onHeard }: { locale: string; country?: string; onHeard: (said: string) => void }) {
  const [can, setCan] = useState(false);
  /** What is being heard, or null when she is not listening. */
  const [hearing, setHearing] = useState<string | null>(null);
  const [trouble, setTrouble] = useState<Trouble | null>(null);
  const open = useRef<Recognition | null>(null);
  const tell = useRef(onHeard);
  useEffect(() => { tell.current = onHeard; }, [onHeard]);
  useEffect(() => { setCan(recognitionCtor() !== null); return () => { const now = open.current; open.current = null; now?.stop(); }; }, []);

  const start = useCallback(() => {
    const Ctor = recognitionCtor();
    if (!Ctor || open.current) return;
    const listener = new Ctor();
    listener.lang = locale === 'en' ? 'en-US' : (TAGS[country ?? ''] ?? 'es-MX');
    listener.interimResults = true;
    listener.continuous = false;
    let said = '';
    let failed: Trouble | null = null;
    listener.onresult = ({ results }) => { said = joined(Array.from(results, (result) => result[0]?.transcript ?? '')); setHearing(said); };
    listener.onerror = ({ error }) => { if (error === 'not-allowed' || error === 'service-not-allowed' || error === 'audio-capture') failed = 'blocked'; else if (error !== 'aborted') failed = 'unheard'; };
    listener.onend = () => {
      const mine = open.current === listener;
      open.current = null;
      setHearing(null);
      if (!mine) return;
      setTrouble(said ? null : failed);
      if (said) tell.current(said);
    };
    open.current = listener;
    setTrouble(null);
    setHearing('');
    try { listener.start(); } catch { open.current = null; setHearing(null); setTrouble('unheard'); }
  }, [locale, country]);
  /** Finished talking: what was heard is sent. */
  const finish = useCallback(() => open.current?.stop(), []);
  /** Changed their mind: what was heard is thrown away. */
  const drop = useCallback(() => { const now = open.current; open.current = null; setHearing(null); setTrouble(null); now?.stop(); }, []);
  return { can, hearing, trouble, start, finish, drop };
}
