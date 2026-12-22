import * as Speech from 'expo-speech';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { wordAt, type Piece } from './readFacts';

/** Reads the pieces one after another with the phone's own voice, and says which word it is on. */
const RATE = 0.92;
const SLOW = 0.68;
export type At = { piece: number; word: number };
export type Aloud = { at: At | null; playing: boolean; mute: boolean; play: (from?: At) => void; pause: () => void };

export function useReadAloud(pieces: readonly Piece[], language: string, slow: boolean): Aloud {
  const [at, setAt] = useState<At | null>(null);
  const [playing, setPlaying] = useState(false);
  const [mute, setMute] = useState(false);
  // What an earlier voice still has to say about itself does not move this one.
  const turn = useRef(0);
  const place = useRef<At | null>(null);
  const goTo = useCallback((next: At | null) => { place.current = next; setAt(next); }, []);

  const start = useCallback((from: At) => {
    const mine = turn.current + 1;
    turn.current = mine;
    const piece = pieces[from.piece];
    if (!piece) return;
    const skipped = piece.places[from.word]?.from ?? 0;
    const now = () => turn.current === mine;
    goTo(from);
    setPlaying(true);
    void Speech.stop();
    Speech.speak(piece.text.slice(skipped), {
      language,
      rate: slow ? SLOW : RATE,
      onBoundary: (event: { charIndex: number }) => { if (now()) goTo({ piece: from.piece, word: wordAt(piece, skipped + event.charIndex) }); },
      onDone: () => {
        if (!now()) return;
        if (from.piece + 1 < pieces.length) return start({ piece: from.piece + 1, word: 0 });
        setPlaying(false);
        goTo(null);
      },
      onError: () => { if (now()) { setPlaying(false); setMute(true); } },
    });
  }, [goTo, language, pieces, slow]);

  const pause = useCallback(() => { turn.current += 1; setPlaying(false); void Speech.stop(); }, []);
  const play = useCallback((from?: At) => { setMute(false); start(from ?? place.current ?? { piece: 0, word: 0 }); }, [start]);
  // Somebody's papers are not read to a room after the phone is put away.
  useEffect(() => { const watch = AppState.addEventListener('change', (state) => { if (state === 'background') pause(); }); return () => watch.remove(); }, [pause]);
  useEffect(() => () => { turn.current += 1; void Speech.stop(); }, []);
  return { at, playing, mute, play, pause };
}
