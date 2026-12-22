import { requireOptionalNativeModule } from 'expo';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, PermissionsAndroid } from 'react-native';
import { failed } from '../alerts/health';
import { hand, voice } from '../engine/kit';
import { useStill } from './feel';

/**
 * What the phone feels and hears (modules/senses). An app installed before it existed does not have it: then the light
 * stays where it is, and what is needed is written.
 */
type Why = 'silence' | 'permission' | 'network' | 'other';
type Events = { tilt: { x: number; y: number }; heard: { text: string }; level: { level: number }; ended: { text: string; why: Why | null } };
type Native = {
  feel: (on: boolean) => void;
  canListen: () => boolean;
  listen: (languages: string[]) => Promise<void>;
  enough: () => Promise<void>;
  hush: () => Promise<void>;
  addListener: <T extends keyof Events>(name: T, listener: (event: Events[T]) => void) => { remove: () => void };
};
const native = requireOptionalNativeModule<Native>('Senses');

/** The same tilt as `hand` (engine/kit.ts), for what is not drawn in 3D: a slab's light, a card. */
export const leaning = { x: new Animated.Value(0), y: new Animated.Value(0) };
const lean = (x: number, y: number) => { hand.x = x; hand.y = y; leaning.x.setValue(x); leaning.y.setValue(y); };

let watching = 0;
let watch: { remove: () => void } | null = null;
/** While something that shines is on the screen, its light follows how the phone is held. Not for who asked for less movement. */
export function useTilt(active: boolean): void {
  const still = useStill();
  const on = active && !still && native !== null;
  useEffect(() => {
    if (!on || !native) return undefined;
    watching += 1;
    if (watching === 1) {
      watch = native.addListener('tilt', ({ x, y }) => lean(x, y));
      native.feel(true);
    }
    return () => {
      watching -= 1;
      if (watching > 0) return;
      native.feel(false);
      watch?.remove();
      watch = null;
      lean(0, 0);
    };
  }, [on]);
}

/** Only one thing is said at a time, and only whoever asked for it hears it. */
type Hearing = { heard: (text: string) => void; ended: (why: Why | null) => void };
let hearing: Hearing | null = null;

/**
 * A phone that listens says all the time how loud it is. When its own voice typing breaks down it says nothing more, not even
 * that it ended, and the screen would wait for ever: after this long without a sign, it has ended.
 */
const DEAF_MS = 10_000;
const LOOK_MS = 1000;
let sign = { at: 0, text: false };
let guard: ReturnType<typeof setInterval> | null = null;
const alive = (text = false) => { sign = { at: Date.now(), text: sign.text || text }; };
function unguard(): void { if (guard) clearInterval(guard); guard = null; }
function keepGuard(): void {
  unguard();
  sign = { at: Date.now(), text: false };
  guard = setInterval(() => {
    if (Date.now() - sign.at < DEAF_MS) return;
    void native?.hush();
    finish(sign.text ? null : 'silence');
  }, LOOK_MS);
}

/** How loud the voice is, for what is not drawn in 3D: the gold line under a field runs as far as it goes. */
export const loud = new Animated.Value(0);
const LOUD_MS = 110;
function level(now: number): void {
  voice.level = now;
  Animated.timing(loud, { toValue: now, duration: LOUD_MS, useNativeDriver: true }).start();
}
function finish(why: Why | null): void {
  const last = hearing;
  hearing = null;
  unguard();
  level(0);
  last?.ended(why);
}
native?.addListener('heard', ({ text }) => { alive(text !== ''); hearing?.heard(text); });
native?.addListener('level', (now) => { alive(); level(now.level); });
native?.addListener('ended', ({ text, why }) => { if (text) hearing?.heard(text); finish(why); });

let hears: boolean | null = null;
/** Whether this phone writes down what is said to it. */
export function canHear(): boolean {
  if (hears === null) try { hears = native?.canListen() ?? false; } catch { hears = false; }
  return hears;
}

/** The town's own Spanish first, then the phone's: one that has neither surely has one of the others. */
const OTHERS = ['es-US', 'es-MX', 'es-ES'];
function languagesOf(placeCode: string | undefined): string[] {
  const country = placeCode?.split('.')[1];
  const phone = Intl.DateTimeFormat().resolvedOptions().locale;
  return [...new Set([...(country ? [`es-${country.toUpperCase()}`] : []), ...(phone.startsWith('es-') ? [phone] : []), ...OTHERS])];
}

export type Ear = {
  listening: boolean;
  problem: Why | null;
  start: (placeCode?: string) => Promise<void>;
  /** They have said it all: what was heard is told. */
  enough: () => void;
  /** They went on to something else: it stops, and nothing more is told. */
  drop: () => void;
  forgive: () => void;
};

/**
 * One thing said out loud, written down by the phone's own voice typing. `onHeard` is told as it goes: always all of it. It
 * listens in Spanish unless `languages` says otherwise, the best first (a list that does not change).
 */
export function useEar(onHeard: (text: string) => void, languages?: string[]): Ear {
  const [listening, setListening] = useState(false);
  const [problem, setProblem] = useState<Why | null>(null);
  const tell = useRef(onHeard);
  tell.current = onHeard;
  const here = useRef(true);
  const me = useRef<Hearing>({ heard: (text) => tell.current(text), ended: (why) => { setListening(false); setProblem(why); } }).current;
  const drop = useCallback(() => {
    if (hearing !== me) return;
    hearing = null;
    unguard();
    level(0);
    setListening(false);
    void native?.hush();
  }, [me]);
  useEffect(() => {
    here.current = true;
    return () => { here.current = false; drop(); };
  }, [drop]);
  const start = useCallback(async (placeCode?: string) => {
    if (!native) return;
    setProblem(null);
    try {
      const allowed = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO!);
      if (allowed !== PermissionsAndroid.RESULTS.GRANTED) return setProblem('permission');
      // They may have left while the phone was asking.
      if (!here.current) return;
      finish(null);
      hearing = me;
      setListening(true);
      keepGuard();
      await native.listen(languages ?? languagesOf(placeCode));
    } catch (error) {
      failed(error, 'ear');
      if (hearing === me) finish('other');
    }
  }, [languages, me]);
  const enough = useCallback(() => { alive(); void native?.enough(); }, []);
  const forgive = useCallback(() => setProblem(null), []);
  return { listening, problem, start, enough, drop, forgive };
}
