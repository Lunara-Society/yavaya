import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { failed } from '../alerts/health';
import type { Gl } from '../engine/kit';
import { Stage3D } from '../engine/Stage3D';
import { createWindowScene, openingOf } from '../engine/windowScene';
import { useBack } from '../hub/back';
import { done, tap, tick, useStill } from '../hub/feel';
import { Icon } from '../hub/icons';
import { Gold, Quiet, styles as kit } from '../hub/kit';
import { gradient, ink, smoked, words } from '../hub/material';
import { useTilt } from '../hub/senses';
import { useScene } from '../hub/useScene';
import { H } from '../words/hubs';
import { SUNRISE as W } from '../words/sunrise';
import { AfterSun } from './AfterSun';
import { isNight, together } from './sunFacts';
import { STEPS, useNotes } from './useNotes';
import type { Sunrise } from './useSunrise';

/**
 * The window of whoever lives alone. Before: it is dark, and the sun waits for a finger. After: the room is lit, and
 * under the sill is what the morning brings. There is a button for whoever does not get on with the finger.
 */
type Props = { sun: Sunrise; onBack: () => void; onPeople: () => void; onTheirs: () => void; open: (tool: string, start?: string) => void };

/** The way of the sun is this much of the view's height, so a thumb can do it in one go. */
const TRAVEL = 0.4;
/** Let go after this and it goes up by itself; before, it sinks again. */
const ENOUGH = 0.5;
/** By itself, one step each so many milliseconds. */
const STEP_MS = 230;
/** The sun looks over the hills once, so it is seen that it moves. */
const PEEK = { to: 0.2, after: 1100, back: 2000 };
const SHOWS_MS = 900;
const AIR = 1 / 220;
/** How far above the first words their dark begins. */
const VEIL = 64;
/** And how far down the dark behind the buttons goes. */
const TOP = 78;

export function Morning({ sun, onBack, onPeople, onTheirs, open }: Props) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const still = useStill();
  const { book, mine, up } = sun;
  const [level, setLevel] = useState(0);
  /** Raised in this visit: only then does the voice say good morning by itself. */
  const [justNow, setJustNow] = useState(false);
  const notes = useNotes(!up || justNow);
  useTilt(true);
  useBack(onBack);

  const people = mine?.people ?? [];
  const names = together(people.map((person) => person.name));
  const newest = people.filter((person) => person.hugAt).sort((a, b) => Date.parse(b.hugAt!) - Date.parse(a.hugAt!))[0];
  // Decided once: the bird stays for as long as somebody is looking, even after it is noted as seen.
  const [seenBefore] = useState(book.hugSeen);
  const hug = newest && (!seenBefore || Date.parse(newest.hugAt!) > Date.parse(seenBefore)) ? newest : null;

  const born = useRef(false);
  const make = useCallback((gl: Gl, w: number, h: number) => createWindowScene(gl, w, h), []);
  const { scene, make: build, stir } = useScene(make, (window) => {
    // A sun that was already up is there when the window is opened; one that is being raised travels.
    window.raise(up ? 1 : level / STEPS, still || !born.current);
    // Whoever sent a hug has to wait for the morning: the bird flies in when it is there.
    window.perch(hug !== null && up, still);
    born.current = true;
  }, [up, still ? level : 0, hug !== null]);
  const opening = openingOf(width, height);
  const under = height * opening.bottom + 10;

  // --- Raising it ---------------------------------------------------------------------
  const free = useRef(!up);
  const way = useRef({ from: 0, step: 0 });
  const timers = useRef<Array<ReturnType<typeof setTimeout>>>([]);
  const later = useCallback((ms: number, what: () => void) => { timers.current.push(setTimeout(what, ms)); }, []);
  const calm = useCallback(() => { timers.current.forEach(clearTimeout); timers.current = []; }, []);
  useEffect(() => calm, [calm]);
  const night = !up && isNight(new Date());
  free.current = !up && !night;

  const reach = useCallback((step: number) => {
    const at = way.current;
    if (step === at.step) return;
    if (step > at.step) notes.bar(step - 1);
    tick();
    at.step = step;
    setLevel(step);
  }, [notes]);
  const rise = sun.raise;
  const arrive = useCallback((call = false) => {
    free.current = false;
    scene.current?.raise(1);
    notes.chord();
    done();
    setJustNow(true);
    void rise(call);
  }, [notes, rise, scene]);
  /** Up by itself, bar by bar, from wherever it is. */
  const climb = useCallback((call = false) => {
    calm();
    free.current = false;
    const from = way.current.step;
    Array.from({ length: STEPS - from }, (_, index) => from + index + 1).forEach((step, index) => later(index * STEP_MS, () => { scene.current?.raise(step / STEPS); reach(step); }));
    later((STEPS - from) * STEP_MS, () => arrive(call));
  }, [arrive, calm, later, reach, scene]);

  useEffect(() => {
    if (up || night || still) return;
    later(PEEK.after, () => scene.current?.raise(PEEK.to));
    later(PEEK.back, () => scene.current?.raise(0));
  }, [later, night, scene, still, up]);

  const does = useRef({ arrive, climb, reach });
  does.current = { arrive, climb, reach };
  // Made once: one made anew in the middle of a stroke would forget where the finger began.
  const finger = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => free.current,
    onMoveShouldSetPanResponder: () => free.current,
    onPanResponderGrant: () => { calm(); way.current = { ...way.current, from: scene.current?.up() ?? 0 }; },
    onPanResponderMove: (_, { dy, vx }) => {
      if (!free.current) return;
      const to = Math.max(0, Math.min(1, way.current.from - dy / (height * TRAVEL)));
      scene.current?.raise(to);
      scene.current?.blow(vx * AIR * STEP_MS);
      does.current.reach(Math.floor(to * STEPS));
      if (to >= 1) does.current.arrive();
    },
    onPanResponderRelease: (_, { dy }) => {
      if (!free.current) return;
      const to = way.current.from - dy / (height * TRAVEL);
      if (to >= ENOUGH) { does.current.climb(); return; }
      scene.current?.raise(0);
      way.current.step = 0;
      setLevel(0);
    },
  }), [calm, height, scene]);

  // --- What is written under it ---------------------------------------------------------
  const seen = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    seen.setValue(0);
    Animated.timing(seen, { toValue: 1, duration: still ? 0 : SHOWS_MS, delay: justNow && !still ? SHOWS_MS / 2 : 0, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
  }, [justNow, night, seen, still, up]);

  const lift = names ? (people.length === 1 ? W.liftSeen(names) : W.liftSeenMany(names)) : W.lift;
  return (
    <View style={kit.room}>
      <Stage3D make={build} scene={scene} stir={stir + level / (STEPS + 1)} still={still} active onFail={(error) => failed(error, 'window')} style={StyleSheet.absoluteFill} fallback={<View style={[styles.plain, up && styles.plainUp]} />} />
      {up ? (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[styles.rises, { paddingTop: under - VEIL }]}>
          <Animated.View style={[styles.page, styles.sheet, { paddingBottom: insets.bottom + 28, opacity: seen }]}>
            <AfterSun sun={sun} hug={hug} justNow={justNow} onPeople={onPeople} onTheirs={onTheirs} onCall={() => void rise(true)} open={open} />
          </Animated.View>
        </ScrollView>
      ) : (
        <>
          <View {...finger.panHandlers} accessible accessibilityLabel={W.touch} accessibilityActions={[{ name: 'activate', label: W.iAmUp }]} onAccessibilityAction={() => { if (!night) climb(); }} style={StyleSheet.absoluteFill} />
          <Animated.View pointerEvents="box-none" style={[styles.page, styles.before, { minHeight: height - under + VEIL, paddingBottom: insets.bottom + 18, opacity: seen }]}>
            <View pointerEvents="none" style={styles.said}>
              <Text accessibilityRole="header" style={words.title}>{night ? W.night : W.hello(book.name)}</Text>
              <Text style={[words.body, styles.lead]}>{night ? W.nightLine : lift}</Text>
            </View>
            {night
              ? <Quiet label={W.breathe} icon="water" onPress={() => open('calm')} />
              : (
                <View style={styles.buttons}>
                  <Gold label={W.iAmUp} onPress={() => climb()} />
                  {people.length ? <Quiet label={W.callMe} icon="phone" onPress={() => climb(true)} /> : <Quiet label={sun.theirs.length ? W.others : W.seeSomebody} icon="heart" onPress={onTheirs} />}
                </View>
              )}
          </Animated.View>
        </>
      )}
      {/* What is scrolled up goes into the dark before it reaches the buttons. */}
      {up ? <View pointerEvents="none" style={[styles.top, { height: insets.top + TOP }]} /> : null}
      <View style={[styles.bar, { paddingTop: insets.top + 6 }]} pointerEvents="box-none">
        <Pressable accessibilityRole="button" accessibilityLabel={H.back} onPressIn={tap} onPress={onBack} hitSlop={8} style={[smoked, kit.back]}><Icon name="back" tint={ink.title} weight={1.9} /></Pressable>
        <View style={kit.grow} pointerEvents="none" />
        <Pressable accessibilityRole="button" accessibilityLabel={W.peopleTitle} onPressIn={tap} onPress={onPeople} hitSlop={8} style={[smoked, kit.back]}><Icon name="company" tint={ink.title} weight={1.7} /></Pressable>
      </View>
    </View>
  );
}

const VEILED = gradient(`linear-gradient(180deg, rgba(4,6,10,0) 0px, rgba(4,6,10,0.72) ${VEIL * 0.62}px, rgba(4,6,10,0.94) ${VEIL * 1.5}px, #04060A ${VEIL * 3}px)`);
const styles = StyleSheet.create({
  top: { position: 'absolute', top: 0, left: 0, right: 0, ...gradient('linear-gradient(180deg, #04060A 0%, rgba(4,6,10,0.94) 58%, rgba(4,6,10,0) 100%)') },
  bar: { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', paddingHorizontal: 18 },
  page: { paddingHorizontal: 22, gap: 14 },
  rises: { flexGrow: 1 },
  /** What is read comes up over the window with its own dark behind it, so it is never read against the sky. */
  sheet: { flexGrow: 1, paddingTop: VEIL, ...VEILED },
  /** It stands on the foot of the page: large letters or a short phone push it up over the window, never off the screen. */
  before: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingTop: VEIL, justifyContent: 'space-between', ...VEILED },
  said: { gap: 6 },
  lead: { fontSize: 18, lineHeight: 26, maxWidth: 520 },
  buttons: { gap: 10 },
  plain: { flex: 1, backgroundColor: '#0B1524' },
  plainUp: { backgroundColor: '#3A5A6E' },
});
