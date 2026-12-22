import * as Speech from 'expo-speech';
import { useCallback, useEffect, useState } from 'react';

/**
 * The phone's own voice, which works without signal and costs nothing. It is not Roxi's voice and
 * never pretends to be. A little slower than usual: it is heard in waiting rooms.
 */
const RATE = 0.94;

export function useVoice(): { speaking: string | null; say: (text: string, language?: string) => void; hush: () => void } {
  const [speaking, setSpeaking] = useState<string | null>(null);
  const hush = useCallback(() => { void Speech.stop(); setSpeaking(null); }, []);
  const say = useCallback((text: string, language = 'es') => {
    void Speech.stop();
    setSpeaking(text);
    const end = () => setSpeaking((now) => (now === text ? null : now));
    Speech.speak(text, { language, rate: RATE, onDone: end, onStopped: end, onError: end });
  }, []);
  useEffect(() => () => { void Speech.stop(); }, []);
  return { speaking, say, hush };
}
