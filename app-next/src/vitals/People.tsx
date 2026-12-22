import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { forget } from '../alerts/local';
import { done, tap, wrong } from '../hub/feel';
import { Icon } from '../hub/icons';
import { Choice, Field, Gold, Rise, Room, Slab, Sure, styles as kit } from '../hub/kit';
import { ink, words } from '../hub/material';
import { H } from '../words/hubs';
import { HAS_WORDS, VITALS as W, WHO_WORDS } from '../words/vitals';
import { aboutOf } from './dialWords';
import { ME, type Book, type Has, type Person, type Who } from './vitalsFacts';

/** Whose readings these are: who holds the phone, and whoever they look after. What is high for one is not for another. */
type Props = { book: Book; setBook: (change: (before: Book) => Book) => void; chosen: string; onChoose: (id: string) => void; onBack: () => void };
const options = <T extends string>(from: Readonly<Record<T, string>>) => (Object.entries(from) as Array<[T, string]>).map(([value, label]) => ({ value, label }));
const NOBODY: Person = { id: '', name: '', who: 'adult', has: [] };

export function People({ book, setBook, chosen, onChoose, onBack }: Props) {
  const [changing, setChanging] = useState<Person | null>(null);
  if (changing) {
    const save = (person: Person) => {
      const id = person.id || Date.now().toString(36);
      const now: Person = { ...person, id, known: true };
      setBook((before) => ({ ...before, people: before.people.some((one) => one.id === id) ? before.people.map((one) => (one.id === id ? now : one)) : [...before.people, now] }));
      done();
      onChoose(id);
    };
    const remove = () => {
      void forget(`medida:${changing.id}:`);
      setBook((before) => ({ people: before.people.filter(({ id }) => id !== changing.id), readings: before.readings.filter(({ person }) => person !== changing.id) }));
      if (changing.id === chosen) onChoose(ME); else setChanging(null);
    };
    return <Form person={changing} onSave={save} onRemove={remove} onBack={() => setChanging(null)} />;
  }
  return (
    <Room title={W.people} line={W.peopleLine} onBack={onBack} footer={<Gold label={W.add} icon="plus" onPress={() => setChanging(NOBODY)} />}>
      {book.people.map((person, i) => (
        <Rise key={person.id} order={i}>
          <Slab label={`${person.name || W.me}. ${aboutOf(person)}`} onPress={() => onChoose(person.id)} style={styles.person}>
            <View style={styles.mark}>{person.id === chosen ? <Icon name="check" size={24} tint={ink.gold} weight={2.2} /> : null}</View>
            <View style={kit.grow}><Text style={words.heading}>{person.name || W.me}</Text><Text style={words.soft}>{aboutOf(person)}</Text></View>
            <Pressable accessibilityRole="button" accessibilityLabel={`${W.change}: ${person.name || W.me}`} hitSlop={10} onPressIn={tap} onPress={() => setChanging(person)} style={({ pressed }) => [styles.change, pressed && kit.quietDown]}><Icon name="pencil" size={22} tint={ink.gold} /></Pressable>
          </Slab>
        </Rise>
      ))}
    </Room>
  );
}

function Form({ person, onSave, onRemove, onBack }: { person: Person; onSave: (person: Person) => void; onRemove: () => void; onBack: () => void }) {
  const [now, setNow] = useState(person);
  const [missing, setMissing] = useState(false);
  const mine = person.id === ME;
  const save = () => {
    if (!mine && !now.name.trim()) { wrong(); return setMissing(true); }
    onSave({ ...now, name: now.name.trim() });
  };
  return (
    <Room title={person.id ? person.name || W.me : W.add} line={W.formLine} onBack={onBack} footer={<Gold label={W.save} icon="check" onPress={save} />}>
      <Field label={W.name} value={now.name} placeholder={mine ? W.nameMine : W.namePlaceholder} maxLength={30} error={missing ? W.needName : null} onChangeText={(name) => { setMissing(false); setNow((before) => ({ ...before, name })); }} />
      <Choice<Who> label={W.who} options={options(WHO_WORDS)} value={now.who} onChange={(who) => setNow((before) => ({ ...before, who }))} />
      <Choice<Has> many label={W.has} options={options(HAS_WORDS)} value={now.has} onChange={(has) => setNow((before) => ({ ...before, has }))} />
      <Text style={words.label}>{W.hasHint}</Text>
      {person.id && !mine ? <Sure label={W.removePerson} ask={W.removePersonAsk(person.name)} yes={H.yes} no={H.no} tone="warn" onYes={onRemove} /> : null}
    </Room>
  );
}

const styles = StyleSheet.create({
  person: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  mark: { width: 26 },
  change: { width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
});
