import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { done, press, wrong } from '../hub/feel';
import { Field, Gold, Note, Opens, Quiet, Room, Slab, Sure, Switch, styles as kit } from '../hub/kit';
import { ink, words } from '../hub/material';
import { call } from '../hub/outside';
import { H } from '../words/hubs';
import { SUNRISE as W } from '../words/sunrise';
import { Homes } from './Homes';
import { homeOf, stateWords } from './stateWords';
import { needsYou, type Phones, type TheirSun } from './sunFacts';
import type { Sunrise } from './useSunrise';

/**
 * One person somebody looks after. On a good morning, a hug to send. On a morning without sun, what to do, in order: call
 * them, call whoever lives near, and only then an emergency number, which from another country does not even ring.
 */
const NONE: Phones = { own: '', near: '', nearName: '' };
/** Its picture leaves room for what there is to do. */
const HOME_PART = 0.52;

type Props = { sun: TheirSun; all: Sunrise; onBack: () => void; open: (tool: string, start?: string) => void };

export function Loved({ sun, all, onBack, open }: Props) {
  const [said, setSaid] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [hugs, setHugs] = useState(0);
  const phones = all.book.phones[sun.id] ?? NONE;
  /** Their number is being written: it stays a field until it is whole, though each digit is already kept. */
  const [writing, setWriting] = useState(!phones.own);
  const change = (part: Partial<Phones>) => all.setBook((before) => ({ ...before, phones: { ...before.phones, [sun.id]: { ...NONE, ...before.phones[sun.id], ...part } } }));
  const lines = stateWords(sun, new Date());
  const needed = needsYou(sun);

  const act = async (body: object, then: string | null) => {
    const reply = await all.act(sun.id, body);
    if (reply.ok) done(); else wrong();
    setSaid(reply.ok ? then : null);
    setProblem(reply.ok ? null : reply.message);
    return reply.ok;
  };
  /** The bird leaves once the hug has: never one that flies with nothing. */
  const hug = async () => {
    press();
    if (await act({ action: 'hug' }, W.hugSent(sun.name))) setHugs((sent) => sent + 1);
  };
  const leave = async () => {
    const reply = await all.stop(sun.id);
    if (reply.ok) { onBack(); return; }
    wrong();
    setProblem(reply.message);
  };

  return (
    <Room title={sun.name} onBack={onBack} stage={<Homes homes={[homeOf(sun)]} part={HOME_PART} hugs={hugs} />}>
      <View style={styles.state}>
        <Text style={[styles.main, needed && { color: ink.ember }]}>{lines.main}</Text>
        {lines.more.map((line) => <Text key={line} style={words.soft}>{line}</Text>)}
      </View>
      {said ? <Note>{said}</Note> : null}
      {problem ? <Note tone="warn">{problem}</Note> : null}

      {needed ? (
        <>
          {sun.state === 'late' ? <Text style={words.body}>{W.lateFirst}</Text> : null}
          {phones.own && !writing ? <Gold label={W.callThem(sun.name)} icon="phone" onPress={() => void call(phones.own)} /> : <Field label={W.phoneOwn(sun.name)} hint={W.onlyHere} placeholder={W.friendPhonePlaceholder} value={phones.own} onChangeText={(own) => change({ own })} onEndEditing={() => setWriting(false)} keyboardType="phone-pad" maxLength={24} />}
          <Quiet label={W.spoke} icon="check" onPress={() => void act({ action: 'spoke' }, W.spokeDone)} />
          {sun.state === 'late' ? (
            <Slab>
              <Text style={words.heading}>{W.noAnswer}</Text>
              {phones.near ? <Quiet label={W.callNear(phones.nearName)} icon="phone" onPress={() => void call(phones.near)} /> : <Text style={words.body}>{W.callNear('')}</Text>}
              <Text style={words.soft}>{W.emergencyLine}</Text>
              <Quiet label={W.emergency} icon="phone" tone="warn" onPress={() => open('emergency')} />
            </Slab>
          ) : null}
        </>
      ) : null}
      {sun.state === 'up' && !needed ? <Gold label={W.sendHug} icon="heart" onPress={() => void hug()} /> : null}

      <Opens label={W.phones} icon="phone" shut={Boolean(phones.own) || needed}>
        <View style={kit.opened}>
          <Text style={words.soft}>{W.phonesLine}</Text>
          <Field label={W.phoneOwn(sun.name)} placeholder={W.friendPhonePlaceholder} value={phones.own} onChangeText={(own) => change({ own })} keyboardType="phone-pad" maxLength={24} />
          <Field label={W.phoneNearName} placeholder={W.friendNamePlaceholder} value={phones.nearName} onChangeText={(nearName) => change({ nearName })} autoCapitalize="words" maxLength={40} />
          <Field label={W.phoneNear} placeholder={W.friendPhonePlaceholder} value={phones.near} onChangeText={(near) => change({ near })} keyboardType="phone-pad" maxLength={24} />
        </View>
      </Opens>
      {all.mail ? <Switch label={W.mail} hint={W.joinMailHint} value={sun.byEmail} onChange={(on) => void act({ action: 'email', on }, null)} /> : null}
      <Sure label={W.stop(sun.name)} ask={W.stopAsk(sun.name)} yes={H.yes} no={H.no} onYes={() => void leave()} />
      <Text style={words.label}>{W.limits}</Text>
    </Room>
  );
}

const styles = StyleSheet.create({
  state: { gap: 3 },
  main: { ...words.body, fontSize: 19, lineHeight: 27, color: ink.title },
});
