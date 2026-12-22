import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { failed } from '../alerts/health';
import { Stage3D } from '../engine/Stage3D';
import { createStringScene } from '../engine/stringScene';
import { done, press, useStill, wrong } from '../hub/feel';
import { Key, Keys } from '../hub/Keys';
import { Choice, Note, Quiet, Room } from '../hub/kit';
import { ink, words } from '../hub/material';
import type { ToolProps } from '../hub/registry';
import { canHear, useEar } from '../hub/senses';
import { useScene } from '../hub/useScene';
import { useVoice } from '../hub/voice';
import { useLocal } from '../local/store';
import { SPEAK_ENGLISH as W } from '../words/english';
import { H } from '../words/hubs';
import { ENGLISH } from './english';
import { goodOf, GOOD, nextOf, sayable, shareOf, understood, wordsOf } from './speakFacts';
import { Word } from './Word';

/**
 * "Hablá inglés": the phone says a phrase for work, the member repeats it, and each word lights up when it was understood.
 * Practice without shame: nobody else hears it. It listens with the phone's own voice typing, set to English.
 */
const HEARS_IN = ['en-US', 'en-GB'];
const SAYS_IN = 'en-US';
const SLOW = 0.5;
/** How far the string goes at each word of the phone's. */
const TOUCH = 0.6;
const EDGES = 36;
const DECKS = ENGLISH.map(({ key, title, cards }) => ({ key, title, cards: sayable(cards) }));
const deckOf = (key: string) => DECKS.find((deck) => deck.key === key) ?? DECKS[0]!;

export function SayIt({ onBack }: ToolProps) {
  const { width } = useWindowDimensions();
  const still = useStill();
  const [best, setBest] = useLocal<Record<string, number>>('ingles-hablado', {});
  const [chosen, setChosen] = useLocal('ingles-mazo', DECKS[0]!.key);
  const deck = deckOf(chosen);
  // Kept from one drawing to the next: a phrase well said stays in view until they go on.
  const [card, setCard] = useState(() => nextOf(deck.cards, best, null)!);
  const [heard, setHeard] = useState('');
  const { speaking, say, hush } = useVoice();
  const { listening, problem, start, enough, drop, forgive } = useEar(setHeard, HEARS_IN);
  const { scene, make, stir } = useScene(createStringScene, () => undefined, []);

  const phrase = useMemo(() => wordsOf(card.front), [card.front]);
  const caught = useMemo(() => understood(card.front, heard), [card.front, heard]);
  const said = caught.filter(Boolean).length;
  const told = heard !== '' && !listening;

  // When the phone finishes listening, what was said is weighed: once.
  const was = useRef(false);
  useEffect(() => {
    if (was.current && told) {
      const share = shareOf(caught);
      setBest((before) => ({ ...before, [card.id]: Math.max(before[card.id] ?? 0, share) }));
      if (share >= GOOD) { done(); scene.current?.shine(); } else wrong();
    }
    was.current = listening;
  }, [card.id, caught, listening, scene, setBest, told]);

  const speak = (text: string, rate?: number) => { drop(); forgive(); say(text, SAYS_IN, { rate, onWord: () => scene.current?.pluck(TOUCH) }); };
  const answer = () => {
    press();
    if (listening) return enough();
    hush();
    setHeard('');
    void start();
  };
  const show = (next: typeof card | null) => { if (!next) return; drop(); setHeard(''); setCard(next); };
  const goOn = () => {
    const next = nextOf(deck.cards, best, card.id);
    show(next);
    if (next) speak(next.front);
  };
  const open = (key: string) => { hush(); setChosen(key); show(nextOf(deckOf(key).cards, best, null)); };
  return (
    <Room title={W.title} line={W.line} onBack={onBack}
      stage={(
        <View accessible accessibilityRole="image" accessibilityLabel={W.string} style={[styles.string, { width: width - EDGES }]}>
          <Stage3D make={make} scene={scene} active still={still} stir={stir} onFail={(error) => failed(error, 'string')} style={StyleSheet.absoluteFill} />
        </View>
      )}
      footer={(
        <Keys>
          <Key icon={speaking ? 'square' : 'hear'} label={speaking ? W.hush : W.hear} onPress={() => (speaking ? hush() : speak(card.front))} />
          {canHear() ? <Key icon={listening ? 'square' : 'mic'} label={listening ? W.enough : W.say} large onPress={answer} /> : null}
          <Key icon="after" label={W.next} onPress={goOn} />
        </Keys>
      )}>
      <View style={styles.phrase}>
        {phrase.map((word, i) => <Word key={`${card.id}-${i}`} word={word} said={caught[i]!} told={told} onPress={() => speak(word, SLOW)} />)}
      </View>
      <Text style={words.soft}>{card.back}</Text>
      {listening && !heard ? <Text style={[words.body, { color: ink.gold }]}>{W.listening}</Text> : null}
      {told ? (
        <View accessibilityLiveRegion="polite" style={styles.result}>
          <Text style={[words.heading, said < phrase.length && styles.partly]}>{W.result(said, phrase.length)}</Text>
          {said < phrase.length ? <Text style={words.label}>{W.heard(heard)}</Text> : null}
        </View>
      ) : null}
      {problem ? <Note tone="warn">{H.unheard[problem]}</Note> : null}
      {canHear() ? null : <Note>{W.cannot}</Note>}
      <Quiet label={W.slowly} icon="hear" onPress={() => speak(card.front, SLOW)} />
      <Progress good={goodOf(deck.cards, best)} of={deck.cards.length} />
      <Choice label={W.deck} options={DECKS.map(({ key, title }) => ({ value: key, label: title }))} value={deck.key} onChange={open} />
      <Text style={words.label}>{W.fair}</Text>
      {canHear() ? <Text style={words.label}>{W.yours}</Text> : null}
    </Room>
  );
}

function Progress({ good, of }: { good: number; of: number }) {
  return (
    <View style={styles.progress}>
      <View style={styles.track}><View style={[styles.done, { width: `${(good / of) * 100}%` }]} /></View>
      <Text style={words.label}>{W.good(good, of)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  string: { height: 132, borderRadius: 24, overflow: 'hidden', backgroundColor: '#0A0C11', boxShadow: 'inset 0 1px 0 rgba(255,231,186,0.2), 0 16px 28px rgba(0,0,0,0.5)' },
  phrase: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 10, rowGap: 2 },
  result: { gap: 4 },
  partly: { fontSize: 18, lineHeight: 25 },
  progress: { gap: 7 },
  track: { height: 5, borderRadius: 3, backgroundColor: '#171C26', overflow: 'hidden' },
  done: { height: 5, borderRadius: 3, backgroundColor: ink.gold },
});
