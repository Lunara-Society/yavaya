import { useCallback, useEffect, useRef } from 'react';
import { sessionToken } from '../../../mobile/src/business/api';
import { useRoxi } from '../../../mobile/src/roxi/voice-context';

// A single handoff for a listing or the two being compared. Nothing starts
// on opening a comparison. A closed screen cannot speak during a later call.
export function useAskRoxi(facts: string, question: string) {
  const { phase, context, say, start } = useRoxi();
  const waiting = useRef<{facts:string; account:ReturnType<typeof sessionToken>} | null>(null);
  const tell = useCallback(() => { context(facts); say(question); }, [context,say,facts,question]);
  useEffect(() => {
    const pending = waiting.current;
    if (!pending) return;
    if (pending.account !== sessionToken() || pending.facts !== facts || phase === 'idle' || phase === 'unsupported') {
      waiting.current = null;
    } else if (phase === 'live') {
      waiting.current = null;
      tell();
    }
  }, [phase,facts,tell]);
  return () => {
    if (!facts || phase === 'unsupported') return;
    if (phase === 'live') return tell();
    if (phase === 'starting' || waiting.current) return;
    const pending = { facts, account:sessionToken() };
    waiting.current = pending;
    void start().catch(() => { if (waiting.current === pending) waiting.current = null; });
  };
}
