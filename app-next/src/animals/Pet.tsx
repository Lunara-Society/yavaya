import { useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Pressable, StyleSheet, Text, View } from 'react-native';
import type Svg from 'react-native-svg';
import { mayAlert } from '../alerts/local';
import { tap } from '../hub/feel';
import { Icon } from '../hub/icons';
import { Choice, Heading, Note, Opens, Quiet, Rise, Room, Slab, Sure, Switch, styles as kit } from '../hub/kit';
import { ink, words } from '../hub/material';
import { sharePicture } from '../hub/picture';
import { useTown } from '../hub/PlaceField';
import type { ToolProps } from '../hub/registry';
import { readLocal, writeLocal } from '../local/store';
import { H } from '../words/hubs';
import { PET as W } from '../words/pets';
import { Medal } from './Medal';
import { ageOf, dateOf, daysFrom, keyOf, planOf, type Given } from './petFacts';
import { CARD, PetCard } from './PetCard';
import { newAnimal, PetForm } from './PetForm';
import { PetNext } from './PetNext';
import { forgetAnimal, setReminders, useAnimal, type Animal } from './pets';
import { PetTag } from './PetTag';

/**
 * "El carné de tu mascota": what each animal of the house needs next, worked out from its age; the phone says so when the day
 * comes. Its medal, its collar's tag and, if it is ever lost, its poster already filled in. Nothing leaves the phone.
 */
const PUPPY_DAYS = 112;
/** The card that is sent is made at its full size when it is asked for. Until then it waits, unseen and tiny, with its photo already read. */
const TINY = 54;
const CATS = ['gat', 'mich', 'minin'];

export function Pet({ onBack, open, with: start }: ToolProps) {
  const [town] = useTown();
  const { house, setHouse, animal, save } = useAnimal();
  const [today, setToday] = useState(() => keyOf(new Date()));
  // Left open overnight, tomorrow it is tomorrow.
  useEffect(() => { const watch = AppState.addEventListener('change', (state) => { if (state === 'active') setToday(keyOf(new Date())); }); return () => watch.remove(); }, []);
  const [page, setPage] = useState<'card' | 'new' | 'edit' | 'tag'>(animal ? 'card' : 'new');
  const country = house.country ?? town?.code.split('.')[1] ?? null;

  if (page === 'tag' && animal) return <PetTag animal={animal} country={country} onCountry={(code) => setHouse((before) => ({ ...before, country: code }))} onBack={() => setPage('card')} />;
  if (page !== 'card' || !animal) {
    const isNew = page === 'new' || !animal;
    const cat = CATS.some((word) => (start ?? '').toLowerCase().includes(word));
    // The phone of the family is the same for all of them; the poster may already have it.
    const phone = house.animals[0]?.phone ?? readLocal<{ phone?: string }>('cartel', {}).phone ?? '';
    return (
      <PetForm key={page} start={isNew ? newAnimal(today, cat ? 'cat' : 'dog', phone) : animal} isNew={isNew} today={today}
        onSave={(next) => { save(next); void setReminders(next, today); setPage('card'); }} onBack={() => (animal ? setPage('card') : onBack())} />
    );
  }
  return <Card key={animal.id} animal={animal} today={today} country={country} onSave={save} onBack={onBack} onPage={setPage} open={open}
    others={house.animals} onShow={(id) => setHouse((before) => ({ ...before, shown: id }))} onRemove={() => {
      void forgetAnimal(animal);
      const left = house.animals.filter(({ id }) => id !== animal.id);
      setHouse((before) => ({ ...before, animals: left, shown: null }));
      if (left.length === 0) setPage('new');
    }} />;
}

type CardProps = { animal: Animal; others: readonly Animal[]; today: string; country: string | null; onSave: (animal: Animal) => void; onShow: (id: string) => void; onRemove: () => void; onPage: (page: 'new' | 'edit' | 'tag') => void } & Pick<ToolProps, 'onBack' | 'open'>;

function Card({ animal, others, today, country, onSave, onShow, onRemove, onPage, onBack, open }: CardProps) {
  const drawing = useRef<Svg | null>(null);
  const [last, setLast] = useState<Given | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const plan = useMemo(() => planOf(animal, today), [animal, today]);
  const now = dateOf(today);
  const age = ageOf(animal.born, today);
  const nameOf = (what: Given['what']) => W.shots[animal.species][what];
  const change = (part: Partial<Animal>) => { const next = { ...animal, ...part }; onSave(next); void setReminders(next, today); };
  const give = (what: Given['what'], on: string) => { const one = { what, on }; setLast(one); change({ given: [...animal.given, one] }); };
  const take = (one: Given) => { tap(); setLast(null); const at = animal.given.findIndex(({ what, on }) => what === one.what && on === one.on); change({ given: animal.given.filter((_, i) => i !== at) }); };
  const tell = async (on: boolean) => {
    setProblem(null);
    if (on && !(await mayAlert(true))) return setProblem(H.noAlerts);
    return change({ tell: on });
  };
  const share = async () => setProblem((await sharePicture(drawing, 'carne', W.cardTitle(animal.name), CARD.width, CARD.height)) ? null : H.failed);
  const lost = () => {
    const photo = animal.photo ? { uri: animal.photo, name: 'mascota.jpg', type: 'image/jpeg' } : null;
    writeLocal('cartel', { kind: 'lost', photo, name: animal.name, looks: animal.looks, where: '', when: '', phone: animal.phone, reward: '' });
    open('poster');
  };
  const had = [...animal.given].sort((a, b) => b.on.localeCompare(a.on));
  return (
    <Room title={animal.name} line={`${W.kinds[animal.species]}, ${W.ageWords(age.n, age.unit)}`} onBack={onBack} page={animal.id}
      stage={<View style={styles.stage}><Medal name={animal.name} phone={animal.phone} face={animal.face} /><Text style={[words.label, styles.hint]}>{W.medalHint}</Text></View>}>
      {others.length > 1 ? <Choice label={W.whose} options={others.map(({ id, name }) => ({ value: id, label: name }))} value={animal.id} onChange={onShow} /> : null}
      {last ? (
        <Rise>
          <Note><Text style={words.body}>{W.noted(nameOf(last.what), dateOf(last.on), now)}</Text><Quiet label={W.undo} onPress={() => take(last)} /></Note>
        </Rise>
      ) : null}
      <Heading>{W.nextTitle}</Heading>
      {plan.map((step, order) => (
        <Rise key={step.what} order={order}><PetNext animal={animal} step={step} today={today} onGiven={give} onOften={(often) => change({ often })} /></Rise>
      ))}
      <Switch label={W.tell} hint={W.tellHint} value={animal.tell} onChange={(on) => void tell(on)} />
      {problem ? <Note tone="warn">{problem}</Note> : null}
      {daysFrom(animal.born, today) < PUPPY_DAYS ? <Note>{W.street}</Note> : null}
      {had.length ? <Opens label={W.hadAll(had.length)} icon="book"><Heading>{W.hadTitle}</Heading>{had.map((one, i) => <Had key={`${one.what}${one.on}${i}`} what={nameOf(one.what)} day={W.day(dateOf(one.on), now)} label={W.forget(nameOf(one.what), dateOf(one.on), now)} onRemove={() => take(one)} />)}</Opens> : null}
      <Slab label={W.tag} onPress={() => onPage('tag')}>
        <View style={styles.row}><Icon name="code" size={30} /><View style={kit.grow}><Text style={words.heading}>{W.tag}</Text><Text style={words.soft}>{W.tagLine}</Text></View></View>
      </Slab>
      <Quiet label={W.lost} icon="poster" onPress={lost} />
      <Quiet label={W.card} icon="share" onPress={() => void share()} />
      <Heading>{W.freeTitle}</Heading>
      <Text style={words.soft}>{(country && W.free[country]) || W.freeAsk}</Text>
      <Heading>{W.warnTitle}</Heading>
      {W.warns.map((text) => <Note key={text} tone="warn">{text}</Note>)}
      <Text style={words.label}>{W.vet}</Text>
      <Quiet label={W.edit} icon="pen" onPress={() => onPage('edit')} />
      <Quiet label={W.another} icon="plus" onPress={() => onPage('new')} />
      <Sure label={W.remove} ask={W.removeAsk} yes={H.yes} no={H.no} tone="warn" onYes={onRemove} />
      <View pointerEvents="none" style={styles.unseen}><PetCard animal={animal} today={today} width={TINY} drawing={drawing} /></View>
    </Room>
  );
}

function Had({ what, day, label, onRemove }: { what: string; day: string; label: string; onRemove: () => void }) {
  return (
    <View style={styles.row}>
      <Text style={[words.body, kit.grow]}>{what}</Text>
      <Text style={[words.soft, kit.tabular]}>{day}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={label} hitSlop={12} onPress={onRemove}><Icon name="close" size={18} tint={ink.soft} /></Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  stage: { gap: 10 },
  hint: { textAlign: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  unseen: { position: 'absolute', left: 0, top: 0, width: TINY, height: (TINY * CARD.height) / CARD.width, opacity: 0 },
});
