import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { mayAlert } from '../alerts/local';
import { agoWords } from '../alerts/Alerts';
import { done, wrong } from '../hub/feel';
import { Choice, Dial, Field, Gold, Heading, Note, Opens, Quiet, Slab, Sure, Switch, Room, styles as kit } from '../hub/kit';
import { words } from '../hub/material';
import { isHere } from '../hub/medical';
import { SignedIn } from '../hub/SignIn';
import { hourWords } from '../salud/careFacts';
import { H } from '../words/hubs';
import { SUNRISE as W } from '../words/sunrise';
import { Invitation } from './Invitation';
import { BY, WAKE, timeOf, type SunBook, type Whose } from './sunFacts';
import type { Sunrise } from './useSunrise';

/**
 * Who sees the sun, and everything about it that is theirs to decide: the hour, days of rest, whether the phone and its
 * voice say good morning, and somebody to write to by WhatsApp.
 */
const RESTS = ['3', '7', '15'] as const;
const dayWords = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' });

export function People({ sun, onBack, onTheirs }: { sun: Sunrise; onBack: () => void; onTheirs: () => void }) {
  const [inviting, setInviting] = useState<Whose | null>(null);
  if (inviting) return <Invitation whose={inviting} onBack={() => { setInviting(null); sun.reload(); }} />;
  return (
    <Room title={W.peopleTitle} line={W.peopleLine} onBack={onBack}>
      <SignedIn why={W.needSignIn}>
        <Watching sun={sun} />
        <Gold label={W.invite} icon="plus" onPress={() => setInviting('mine')} />
        {sun.mine?.people.length ? <><Hour sun={sun} /><Rest sun={sun} /></> : null}
      </SignedIn>
      <Mornings sun={sun} />
      <Friend book={sun.book} setBook={sun.setBook} />
      <Quiet label={sun.theirs.length ? W.others : W.seeSomebody} icon="heart" onPress={onTheirs} />
      <Text style={words.label}>{W.limits}</Text>
    </Room>
  );
}

function Watching({ sun }: { sun: Sunrise }) {
  const [problem, setProblem] = useState<string | null>(null);
  const people = sun.mine?.people ?? [];
  const remove = async (id: string) => {
    const reply = await sun.stop(id);
    if (reply.ok) done(); else wrong();
    setProblem(reply.ok ? null : reply.message);
  };
  return (
    <>
      {people.length === 0 && !sun.loading ? <Note>{W.peopleNone}</Note> : null}
      {problem ?? (sun.message && !sun.mine) ? <Note tone="warn">{problem ?? sun.message ?? ''}</Note> : null}
      {people.map((person) => (
        <Slab key={person.id}>
          <Text style={words.heading}>{person.name}</Text>
          <Text style={words.soft}>{person.hugAt ? W.peopleHug(agoWords(person.hugAt)) : W.peopleSince}</Text>
          <Sure label={W.remove} ask={W.removeAsk(person.name)} yes={W.remove} no={H.no} onYes={() => void remove(person.id)} />
        </Slab>
      ))}
    </>
  );
}

/** By when their people are told. It is only sent when they press: a dial passes through many hours on its way. */
function Hour({ sun }: { sun: Sunrise }) {
  const now = sun.mine?.byMinute ?? BY.usual;
  const [minute, setMinute] = useState(now);
  const [said, setSaid] = useState<string | null>(null);
  const save = async () => {
    const reply = await sun.save({ byMinute: minute });
    if (reply.ok) done(); else wrong();
    setSaid(reply.ok ? W.bySaved : reply.message);
  };
  return (
    <>
      <Dial label={W.byTitle} min={BY.from} max={BY.to} step={BY.step} value={minute} onChange={(next) => { setMinute(next); setSaid(null); }} show={(value) => hourWords(timeOf(value))} />
      {minute !== now ? <Quiet label={W.bySave} icon="check" onPress={() => void save()} /> : null}
      {said ? <Note>{said}</Note> : null}
    </>
  );
}

function Rest({ sun }: { sun: Sunrise }) {
  const [problem, setProblem] = useState<string | null>(null);
  const until = sun.mine?.state === 'resting' ? sun.mine.restUntil : null;
  const rest = async (days: number) => {
    const reply = await sun.save({ restDays: days });
    if (reply.ok) done(); else wrong();
    setProblem(reply.ok ? null : reply.message);
  };
  return (
    <>
      <Heading>{W.restTitle}</Heading>
      {until ? <><Note>{W.resting(dayWords(until))}</Note><Quiet label={W.restEnd} icon="sun" onPress={() => void rest(0)} /></> : (
        <>
          <Text style={words.soft}>{W.restLine}</Text>
          <Choice options={RESTS.map((value) => ({ value, label: W.restDays(Number(value)) }))} value={null} onChange={(value) => void rest(Number(value))} />
        </>
      )}
      {problem ? <Note tone="warn">{problem}</Note> : null}
    </>
  );
}

/** The phone's good morning, and the voice's. */
function Mornings({ sun: { book, setBook } }: { sun: Sunrise }) {
  const [refused, setRefused] = useState(false);
  const on = book.wakeMinute !== null;
  const wake = async (next: boolean) => {
    const may = !next || (await mayAlert(true));
    setRefused(!may);
    if (may) setBook((before) => ({ ...before, wakeMinute: next ? WAKE.usual : null }));
  };
  return (
    <>
      <Heading>{W.title}</Heading>
      <Field label={W.nameLabel} placeholder={W.namePlaceholder} value={book.name} onChangeText={(name) => setBook((before) => ({ ...before, name }))} autoCapitalize="words" maxLength={40} />
      <Switch label={W.wake} hint={W.wakeHint} value={on} onChange={(next) => void wake(next)} />
      {refused ? <Note tone="warn">{H.noAlerts}</Note> : null}
      {on ? <Dial label={W.wakeHour} min={WAKE.from} max={WAKE.to} step={WAKE.step} value={book.wakeMinute ?? WAKE.usual} onChange={(wakeMinute) => setBook((before) => ({ ...before, wakeMinute }))} show={(value) => hourWords(timeOf(value))} /> : null}
      <Switch label={W.aloud} hint={isHere('care') ? W.aloudHint : W.aloudHintShort} value={book.aloud} onChange={(aloud) => setBook((before) => ({ ...before, aloud }))} />
    </>
  );
}

function Friend({ book, setBook }: { book: SunBook; setBook: Sunrise['setBook'] }) {
  const change = (part: Partial<SunBook['friend']>) => setBook((before) => ({ ...before, friend: { ...before.friend, ...part } }));
  return (
    <Opens label={W.friendTitle} icon="share" shut={!book.friend.phone}>
      <View style={styles.friend}>
        <Text style={words.soft}>{W.friendLine}</Text>
        <Field label={W.friendName} placeholder={W.friendNamePlaceholder} value={book.friend.name} onChangeText={(name) => change({ name })} autoCapitalize="words" maxLength={40} />
        <Field label={W.friendPhone} hint={W.onlyHere} placeholder={W.friendPhonePlaceholder} value={book.friend.phone} onChangeText={(phone) => change({ phone })} keyboardType="phone-pad" maxLength={24} />
      </View>
    </Opens>
  );
}

const styles = StyleSheet.create({ friend: { ...kit.opened } });
