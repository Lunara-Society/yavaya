import { useCallback, useMemo, useState } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { done, useStill, wrong } from '../hub/feel';
import { Choice, Field, Gold, Heading, Note, Quiet, Room, Slab, Sure, styles as kit } from '../hub/kit';
import { words } from '../hub/material';
import type { ToolProps } from '../hub/registry';
import { useVoice } from '../hub/voice';
import { useLocal } from '../local/store';
import { H } from '../words/hubs';
import { CARDS as W } from '../words/moments';
import { NEW_A_DAY, dayOf, knownOf, pile, remember, type Card, type Memory } from './cardsFacts';
import { ENGLISH } from './english';
import { FlipCard } from './FlipCard';

/** "Tarjetas para aprender": a few minutes a day, without signal. English for work, and whatever the member writes for themselves. */
const OWN = 'own';
const DECKS = [...ENGLISH.map(({ key, title }) => ({ value: key, label: title })), { value: OWN, label: W.own }];
type Mode = { deck: string; first: 'front' | 'back' };
type Fresh = { day: string; count: number };

export function Cards({ onBack }: ToolProps) {
  const { width } = useWindowDimensions();
  const still = useStill();
  const { say, hush } = useVoice();
  const [memories, setMemories] = useLocal<Record<string, Memory>>('tarjetas-memoria', {});
  const [own, setOwn] = useLocal<Card[]>('tarjetas-propias', []);
  const [mode, setMode] = useLocal<Mode>('tarjetas-modo', { deck: ENGLISH[0]!.key, first: 'front' });
  const [fresh, setFresh] = useLocal<Fresh>('tarjetas-hoy', { day: '', count: 0 });
  const [adding, setAdding] = useState(false);
  const today = dayOf(new Date());
  const cards = useMemo(() => (mode.deck === OWN ? own : ENGLISH.find((deck) => deck.key === mode.deck)?.cards ?? []), [mode.deck, own]);
  const newLeft = Math.max(0, NEW_A_DAY - (fresh.day === today ? fresh.count : 0));
  const deal = useCallback((extra: number) => ({ queue: pile(cards, memories, today, extra), done: 0, dealt: 0 }), [cards, memories, today]);
  const [table, setTable] = useState(() => deal(newLeft));
  const [turned, setTurned] = useState(false);
  const card = table.queue[0];

  const open = (deck: string) => {
    const chosen = deck === OWN ? own : ENGLISH.find((item) => item.key === deck)?.cards ?? [];
    setMode((before) => ({ ...before, deck }));
    setTable({ queue: pile(chosen, memories, today, newLeft), done: 0, dealt: 0 });
    setTurned(false);
    hush();
  };
  const answer = (knew: boolean) => {
    if (!card) return;
    hush();
    if (!memories[card.id]) setFresh((before) => ({ day: today, count: (before.day === today ? before.count : 0) + 1 }));
    setMemories((before) => ({ ...before, [card.id]: remember(before[card.id], knew, today) }));
    setTurned(false);
    // A card that was missed comes round again before the pile is put away.
    // Even the last missed card needs a fresh view after it has slid offscreen.
    setTable(({ queue: [first, ...rest], done: count, dealt }) => ({
      dealt: dealt + 1,
      queue: knew || !first ? rest : [...rest, first],
      done: knew ? count + 1 : count,
    }));
    if (knew && table.queue.length === 1) done();
  };

  if (adding) return <NewCard onBack={() => { setAdding(false); open(OWN); }} onSave={(next) => setOwn((before) => [...before, next])} />;

  const english = mode.deck !== OWN;
  const flipped = english && mode.first === 'back';
  const side = Math.min(width - 36, 420);
  return (
    <Room title={W.title} line={card ? W.left(table.queue.length) : W.line} onBack={onBack}
      stage={card ? (
        <FlipCard key={`${card.id}-${table.dealt}`} front={flipped ? card.back : card.front} back={flipped ? card.front : card.back} turned={turned} waiting={table.queue.length - 1}
          width={side} height={Math.round(side * 0.72)} still={still} onTurn={() => setTurned((before) => !before)} onDeal={answer} />
      ) : undefined}
      footer={card ? (
        <View style={kit.pair}>
          <View style={kit.grow}><Quiet label={W.again} onPress={() => answer(false)} /></View>
          <View style={kit.grow}><Gold label={W.know} icon="check" onPress={() => answer(true)} /></View>
        </View>
      ) : <Gold label={W.add} icon="plus" onPress={() => setAdding(true)} />}>
      {card ? null : <Finished count={table.done} empty={!english && own.length === 0} />}
      {card && english ? <Quiet label={W.listen} icon="hear" onPress={() => say(card.front, 'en-US')} /> : null}
      <Choice label={W.decks} options={DECKS} value={mode.deck} onChange={open} />
      {english ? <Choice label={W.first} options={[{ value: 'front' as const, label: W.sides.front }, { value: 'back' as const, label: W.sides.back }]} value={mode.first} onChange={(first) => { setMode((before) => ({ ...before, first })); setTurned(false); }} /> : null}
      {cards.length ? <Text style={words.soft}>{W.known(knownOf(cards, memories), cards.length)}</Text> : null}
      {!card && cards.some((item) => !memories[item.id]) ? <Quiet label={W.more} icon="cards" onPress={() => { setTable(deal(NEW_A_DAY)); setTurned(false); }} /> : null}
      {card ? <Quiet label={W.add} icon="plus" onPress={() => setAdding(true)} /> : null}
      {!english && own.length ? <Own cards={own} remove={(id) => { setOwn((before) => before.filter((item) => item.id !== id)); setTable((before) => ({ ...before, queue: before.queue.filter((item) => item.id !== id) })); }} /> : null}
    </Room>
  );
}

function Finished({ count, empty }: { count: number; empty: boolean }) {
  if (empty) return <Note>{W.ownNone}</Note>;
  return <Slab><Text style={words.heading}>{W.finished}</Text><Text style={words.soft}>{count ? W.finishedLine(count) : W.nothing}</Text></Slab>;
}

const Own = ({ cards, remove }: { cards: Card[]; remove: (id: string) => void }) => (
  <>
    <Heading>{W.own}</Heading>
    {cards.map((card) => (
      <View key={card.id} style={styles.own}>
        <Text style={words.body}>{card.front}</Text>
        <Text style={words.soft}>{card.back}</Text>
        <Sure label={W.remove} ask={W.removeAsk} yes={H.yes} no={H.no} tone="warn" onYes={() => remove(card.id)} />
      </View>
    ))}
  </>
);

function NewCard({ onBack, onSave }: { onBack: () => void; onSave: (card: Card) => void }) {
  const [front, setFront] = useState('');
  const [back, setBack] = useState('');
  const [saved, setSaved] = useState(false);
  const save = () => {
    if (!front.trim() || !back.trim()) return wrong();
    done();
    onSave({ id: `mine-${Date.now().toString(36)}`, front: front.trim(), back: back.trim() });
    setFront('');
    setBack('');
    setSaved(true);
  };
  return (
    <Room title={W.add} onBack={onBack} footer={<Gold label={W.save} icon="check" disabled={!front.trim() || !back.trim()} onPress={save} />}>
      <Field label={W.frontField} value={front} placeholder={W.frontPlaceholder} multiline maxLength={160} onChangeText={(text) => { setFront(text); setSaved(false); }} />
      <Field label={W.backField} value={back} placeholder={W.backPlaceholder} multiline maxLength={160} onChangeText={setBack} />
      {saved ? <Note>{W.saved}</Note> : null}
    </Room>
  );
}

const styles = StyleSheet.create({ own: { gap: 6, paddingBottom: 12 } });
