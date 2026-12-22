import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { call, whatsapp } from '../hub/outside';
import { Gold, Heading, Note, Quiet, Slab, styles as kit } from '../hub/kit';
import { ink, words } from '../hub/material';
import { isHere } from '../hub/medical';
import { useTown } from '../hub/PlaceField';
import { useTeller, type Said } from '../letters/useTeller';
import { readLocal } from '../local/store';
import { EMPTY_BOOK, clock, hourWords, type CareBook } from '../salud/careFacts';
import { countryOf } from '../salud/emergencyNumbers';
import { SUNRISE as W } from '../words/sunrise';
import { hourAloud, needsYou, timeOf, todayOf, together, type Person, type Today } from './sunFacts';
import type { Sunrise } from './useSunrise';

/**
 * What is under the window once the sun is up: who knows, whoever sent a hug, and the day that begins, which the phone's
 * voice also says: the date, what there is to take and where there is to go. All of that is read from this phone.
 */
type Props = { sun: Sunrise; hug: Person | null; justNow: boolean; onPeople: () => void; onTheirs: () => void; onCall: () => void; open: (tool: string, start?: string) => void };

/** The chord of the marimba dies away first. */
const SPEAKS_MS = 1700;
/** Only the first letter: "Martes, 22 de diciembre". */
const upper = (text: string) => `${text.charAt(0).toUpperCase()}${text.slice(1)}`;
const dateWords = (now: Date) => now.toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' });

function speech({ name, people, hug, today, told }: { name: string; people: readonly Person[]; hug: Person | null; today: Today; told: boolean }): Said[] {
  const names = together(people.map((person) => person.name));
  const S = W.said;
  const lines = [
    S.hello(name),
    S.today(dateWords(new Date())),
    ...(names && told ? [people.length === 1 ? S.knows(names) : S.know(names)] : []),
    ...(hug ? [S.hug(hug.name)] : []),
    ...today.doses.map((dose) => S.dose(hourAloud(dose.minute), together(dose.names))),
    ...today.visits.map((visit) => S.visit(hourAloud(visit.minute), visit.what, visit.place)),
    S.free,
  ];
  return lines.map((say) => ({ say }));
}

export function AfterSun({ sun, hug, justNow, onPeople, onTheirs, onCall, open }: Props) {
  const { book, setBook, mine, theirs, lastAt, waiting } = sun;
  const { tell, hush, speaking } = useTeller();
  const [alone, setAlone] = useState(false);
  const today = useMemo(() => todayOf(readLocal<CareBook>('cuidado', EMPTY_BOOK), new Date()), []);
  const people = mine?.people ?? [];
  const names = together(people.map((person) => person.name));
  const asked = Boolean(mine?.callAt);
  const inNeed = theirs.filter(needsYou);
  const { friend } = book;

  const lines = speech({ name: book.name, people, hug, today, told: !waiting });
  // Once, and only on the morning it was raised: opening the window again at noon is quiet.
  useEffect(() => {
    if (!justNow || !book.aloud) return undefined;
    const soon = setTimeout(() => tell(lines), SPEAKS_MS);
    return () => clearTimeout(soon);
    // What is said is what is true when it was raised.
  }, [justNow]);
  // The bird has been seen: it will not come back with the same hug.
  useEffect(() => { if (hug?.hugAt) setBook((before) => ({ ...before, hugSeen: hug.hugAt })); }, [hug?.hugAt, setBook]);

  return (
    <>
      <View style={styles.said}>
        <Text accessibilityRole="header" style={words.title}>{W.upAt(lastAt ? hourWords(clock(new Date(lastAt))) : '')}</Text>
        {names ? <Text style={[words.body, styles.lead]}>{waiting ? W.waits : people.length === 1 ? W.knows(names) : W.know(names)}</Text> : <Text style={[words.body, styles.lead]}>{W.nobodyYet}</Text>}
      </View>

      {hug ? (
        <View style={styles.hug}>
          <Text style={words.heading}>{W.hug(hug.name)}</Text>
          <Text style={words.soft}>{W.hugLine}</Text>
        </View>
      ) : null}
      {inNeed.length ? <Gold label={W.othersNeed(together(inNeed.map((one) => one.name)))} onPress={onTheirs} /> : null}
      {names ? null : <Gold label={W.choose} icon="company" onPress={onPeople} />}
      {friend.phone || !names ? <Quiet label={W.tellFriend(friend.name)} icon="share" onPress={() => void whatsapp(W.friendText, friend.phone)} /> : null}

      {asked && names ? <Note>{people.length === 1 ? W.asked(names) : W.askedMany(names)}</Note> : null}
      {asked && names ? null : <Quiet label={W.callMe} icon="phone" onPress={() => (names ? onCall() : setAlone(true))} />}
      {alone && !names ? <SomebodyToTalkTo friend={friend} open={open} /> : null}

      <Heading>{W.day}</Heading>
      <Slab>
        <Text style={words.heading}>{upper(dateWords(new Date()))}</Text>
        {today.doses.map((dose) => <Row key={`d${dose.minute}`} minute={dose.minute} text={W.dose(together(dose.names))} />)}
        {today.visits.map((visit) => <Row key={`v${visit.minute}${visit.what}`} minute={visit.minute} text={W.visit(visit.what, visit.place)} />)}
        {isHere('care') && today.doses.length + today.visits.length === 0 ? <Text style={words.soft}>{W.dayFree}</Text> : null}
        <Quiet label={speaking ? W.dayHush : W.dayAloud} icon="hear" onPress={() => (speaking ? hush() : tell(lines))} />
        {isHere('care') ? <Quiet label={W.dayOpen} icon="pill" onPress={() => open('care')} /> : null}
      </Slab>
      {inNeed.length ? null : <Quiet label={theirs.length ? W.others : W.seeSomebody} icon="heart" onPress={onTheirs} />}
      <Text style={words.label}>{W.limits}</Text>
    </>
  );
}

/** They would like to be called, and nobody of theirs is here: nobody who says so is left without anybody. */
function SomebodyToTalkTo({ friend, open }: { friend: { name: string; phone: string }; open: (tool: string) => void }) {
  const [town] = useTown();
  const line = countryOf(town?.code).support.find((one) => one.who === W.callListen);
  return (
    <Slab>
      <Text style={words.heading}>{W.callTitle}</Text>
      <Text style={words.soft}>{W.callLine}</Text>
      {friend.phone ? <Quiet label={W.callFriend(friend.name)} icon="phone" onPress={() => void call(friend.phone)} /> : null}
      {line ? <Quiet label={`${line.who}: ${line.number}`} icon="phone" onPress={() => open('emergency')} /> : null}
      <Quiet label={W.callCompany} icon="company" onPress={() => open('company')} />
    </Slab>
  );
}

function Row({ minute, text }: { minute: number; text: string }) {
  return (
    <View style={styles.row}>
      <Text style={[words.body, styles.hour]}>{hourWords(timeOf(minute))}</Text>
      <Text style={[words.body, kit.grow]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  said: { gap: 6 },
  lead: { fontSize: 18, lineHeight: 26, maxWidth: 520 },
  hug: { gap: 2, borderLeftWidth: 2, borderLeftColor: '#3FB8B0', paddingLeft: 14, paddingVertical: 2 },
  row: { flexDirection: 'row', gap: 14, alignItems: 'baseline', paddingVertical: 6, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: ink.line },
  hour: { minWidth: 92, color: ink.title, fontVariant: ['tabular-nums'] },
});
