import * as Speech from 'expo-speech';
import { useCallback, useEffect, useState } from 'react';

/**
 * The phone's own voice, which works without signal and costs nothing. It is not Roxi's voice and
 * never pretends to be. A little slower than usual: it is heard in waiting rooms.
 */
const RATE = 0.94;

export type Manner = { /** 1 is as people talk; half of it, for who is learning. */ rate?: number; /** Told at every word, as it begins. */ onWord?: () => void };
export type Voice = { speaking: string | null; say: (text: string, language?: string, manner?: Manner) => void; hush: () => void };
export function useVoice(): Voice {
  const [speaking, setSpeaking] = useState<string | null>(null);
  const hush = useCallback(() => { void Speech.stop(); setSpeaking(null); }, []);
  const say = useCallback((text: string, language = 'es', { rate = RATE, onWord }: Manner = {}) => {
    void Speech.stop();
    setSpeaking(text);
    const end = () => setSpeaking((now) => (now === text ? null : now));
    Speech.speak(text, { language, rate, onDone: end, onStopped: end, onError: end, ...(onWord ? { onBoundary: onWord } : {}) });
  }, []);
  useEffect(() => () => { void Speech.stop(); }, []);
  return { speaking, say, hush };
}
