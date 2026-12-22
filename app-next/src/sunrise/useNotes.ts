import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { failed } from '../alerts/health';

/**
 * The marimba that rises with the sun (assets/sound/sol-*.mp3, made by tools/sound/marimba.py): one bar for each part of
 * the way, and a rolled chord when it is up. Each bar has its own player, so one can ring while the next is struck.
 */
const BARS = [
  require('../../assets/sound/sol-1.mp3'), require('../../assets/sound/sol-2.mp3'), require('../../assets/sound/sol-3.mp3'), require('../../assets/sound/sol-4.mp3'),
  require('../../assets/sound/sol-5.mp3'), require('../../assets/sound/sol-6.mp3'), require('../../assets/sound/sol-7.mp3'), require('../../assets/sound/sol-8.mp3'),
];
const CHORD = require('../../assets/sound/sol-arriba.mp3');
export const STEPS = BARS.length;

const strike = (player: AudioPlayer | undefined): void => {
  if (!player) return;
  player.seekTo(0).then(() => player.play(), (error: unknown) => failed(error, 'marimba'));
};

export function useNotes(wanted: boolean): { bar: (step: number) => void; chord: () => void } {
  const players = useRef<AudioPlayer[]>([]);
  useEffect(() => {
    if (!wanted) return undefined;
    try {
      setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' }).catch((error: unknown) => failed(error, 'marimba'));
      players.current = [...BARS, CHORD].map((sound) => createAudioPlayer(sound));
    } catch (error) {
      // A phone that cannot play them still raises its sun.
      failed(error, 'marimba');
    }
    const made = players.current;
    return () => {
      players.current = [];
      made.forEach((player) => { try { player.remove(); } catch { /* It went with the screen. */ } });
    };
  }, [wanted]);
  const bar = useCallback((step: number) => strike(players.current[Math.max(0, Math.min(STEPS - 1, step))]), []);
  const chord = useCallback(() => strike(players.current[STEPS]), []);
  return useMemo(() => ({ bar, chord }), [bar, chord]);
}
