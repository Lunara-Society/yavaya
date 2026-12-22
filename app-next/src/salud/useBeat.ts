import { setAudioModeAsync, useAudioPlayer } from 'expo-audio';
import { useEffect, useMemo, useRef, useState } from 'react';
import { failed } from '../alerts/health';
import type { Clock } from '../engine/aidScene';
import { beatAt, LOOPS, type Beat } from '../engine/rhythm';

/**
 * The beat for a chest, heard and counted. The sound goes round without a seam; where it is, is asked of the player now and
 * then and followed by the phone's own clock in between, so what is heard, seen and counted is one thing. If the sound
 * cannot be played, the count goes on.
 */
const ASKED_MS = 250;
const LOOKS_MS = 40;
const MS = 1000;
/** Further off than this, it has jumped; less, and it is brought in little by little. */
const JUMPED_MS = 180;
const NUDGE = 0.2;

const SOUNDS = { push: require('../../assets/sound/ritmo.mp3'), both: require('../../assets/sound/ritmo-30-2.mp3') } as const;

export function useBeat({ on, breaths, loud }: { on: boolean; breaths: boolean; loud: boolean }): { time: Clock | null; beat: Beat | null } {
  const kind = breaths ? 'both' : 'push';
  const player = useAudioPlayer(SOUNDS[kind], { updateInterval: ASKED_MS });
  const zero = useRef(0);
  const [beat, setBeat] = useState<Beat | null>(null);

  useEffect(() => {
    if (!on) return undefined;
    zero.current = performance.now();
    setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'mixWithOthers' }).catch((error: unknown) => failed(error, 'beat'));
    player.loop = true;
    player.play();
    const watch = player.addListener('playbackStatusUpdate', ({ playing, currentTime }) => {
      if (!playing) return;
      const loop = LOOPS[kind] * MS;
      const now = performance.now();
      const own = (now - zero.current) % loop;
      const off = ((currentTime * MS - own + loop * 1.5) % loop) - loop / 2;
      zero.current -= Math.abs(off) > JUMPED_MS ? off : off * NUDGE;
    });
    return () => { watch.remove(); try { player.pause(); } catch { /* It was already let go with the screen. */ } };
  }, [kind, on, player]);
  useEffect(() => { player.volume = loud ? 1 : 0; }, [loud, player]);

  const time = useMemo<Clock | null>(() => (on ? { breaths, at: () => { const loop = LOOPS[breaths ? 'both' : 'push']; return ((((performance.now() - zero.current) / MS) % loop) + loop) % loop; } } : null), [breaths, on]);
  // The screen is only told when the count changes.
  useEffect(() => {
    if (!time) { setBeat(null); return undefined; }
    const look = setInterval(() => {
      const now = beatAt(time.at(), time.breaths);
      setBeat((before) => (before?.kind === now.kind && ('count' in before ? before.count : 0) === ('count' in now ? now.count : 0) ? before : now));
    }, LOOKS_MS);
    return () => clearInterval(look);
  }, [time]);
  return { time, beat };
}
