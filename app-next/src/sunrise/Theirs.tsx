import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { newsAreOn, setNews } from '../alerts/news';
import { MOST_HOUSES, placesFor } from '../engine/housesScene';
import { done, tap } from '../hub/feel';
import { Gold, Note, Quiet, Room, Slab, Waiting } from '../hub/kit';
import { ink, words } from '../hub/material';
import { SignedIn } from '../hub/SignIn';
import { H } from '../words/hubs';
import { SUNRISE as W } from '../words/sunrise';
import { Homes } from './Homes';
import { Invitation } from './Invitation';
import { homeOf, stateWords } from './stateWords';
import { inOrder, needsYou, type TheirSun } from './sunFacts';
import { Loved } from './Loved';
import type { Sunrise } from './useSunrise';

/** "El sol de los tuyos": a street with a house for each person, and under it each of them, whoever needs somebody first. */
type Props = { sun: Sunrise; onBack: () => void; onJoin: () => void; /** To their own window. */ onMine: () => void; open: (tool: string, start?: string) => void };

export function Theirs({ sun, onBack, onJoin, onMine, open }: Props) {
  const [asking, setAsking] = useState(false);
  const [who, setWho] = useState<string | null>(null);
  const suns = inOrder(sun.theirs);
  const one = suns.find((each) => each.id === who);
  if (asking) return <Invitation whose="yours" onBack={() => { setAsking(false); sun.reload(); }} />;
  if (one) return <Loved sun={one} all={sun} onBack={() => setWho(null)} open={open} />;
  return (
    <Room title={W.theirsTitle} line={suns.length ? W.theirsLine : W.theirsNone} onBack={onBack} stage={suns.length ? <Street suns={suns} onPick={setWho} /> : <Homes homes={[]} />}>
      <SignedIn why={W.signInTheirs}>
        {sun.loading ? <Waiting /> : null}
        {sun.message && !suns.length ? <><Note tone="warn">{sun.message}</Note><Quiet label={H.retry} onPress={sun.reload} /></> : null}
        {suns.length ? <Ringing /> : null}
        {suns.map((each) => <Card key={each.id} sun={each} onPress={() => setWho(each.id)} />)}
        {suns.length ? <Quiet label={W.theirsAsk} icon="plus" onPress={() => setAsking(true)} /> : <Gold label={W.theirsAsk} icon="plus" onPress={() => setAsking(true)} />}
        <Quiet label={W.joinCode} icon="code" onPress={onJoin} />
        <Quiet label={W.myWindow} icon="sun" onPress={onMine} />
      </SignedIn>
      <Text style={words.label}>{W.limits}</Text>
    </Room>
  );
}

/** Whoever is waiting to be told needs a phone that tells them. */
function Ringing() {
  const [on, setOn] = useState(newsAreOn);
  const [refused, setRefused] = useState(false);
  if (on) return null;
  const turnOn = async () => { const now = await setNews(true); setOn(now); setRefused(!now); if (now) done(); };
  return (
    <>
      <Note tone="warn">{refused ? W.alertsRefused : W.alertsOff}</Note>
      <Quiet label={W.alertsOn} icon="bell" onPress={() => void turnOn()} />
    </>
  );
}

function Card({ sun, onPress }: { sun: TheirSun; onPress: () => void }) {
  const lines = stateWords(sun, new Date());
  return (
    <Slab label={`${sun.name}. ${lines.main}`} onPress={onPress}>
      <Text style={words.heading}>{sun.name}</Text>
      <Text style={[words.body, needsYou(sun) && { color: ink.ember }]}>{lines.main}</Text>
      {lines.more.map((line) => <Text key={line} style={words.soft}>{line}</Text>)}
    </Slab>
  );
}

function Street({ suns, onPick }: { suns: readonly TheirSun[]; onPick: (id: string) => void }) {
  const living = suns.slice(0, MOST_HOUSES);
  const { cells, first } = placesFor(living.length);
  const doors = Array.from({ length: cells }, (_, place) => living[place - first]);
  return (
    <View>
      <Homes homes={living.map(homeOf)} />
      {/* The door of each house is a button: the names are written under them, where there is room for what a name needs. */}
      <View style={[StyleSheet.absoluteFill, styles.doors]} pointerEvents="box-none">
        {doors.map((sun, place) => (
          <Pressable key={sun?.id ?? `empty${place}`} disabled={!sun} accessible={Boolean(sun)} accessibilityRole="button" accessibilityLabel={sun ? `${sun.name}. ${stateWords(sun, new Date()).main}` : undefined}
            onPressIn={sun ? tap : undefined} onPress={() => { if (sun) onPick(sun.id); }} style={styles.door} />
        ))}
      </View>
      <View style={styles.names}>
        {doors.map((sun, place) => (
          <Text key={sun?.id ?? `empty${place}`} importantForAccessibility="no" numberOfLines={2} style={[styles.name, sun && needsYou(sun) && { color: ink.ember }]}>{sun?.name ?? ''}</Text>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  doors: { flexDirection: 'row' },
  door: { flex: 1 },
  names: { flexDirection: 'row', marginTop: -10 },
  name: { flex: 1, textAlign: 'center', fontSize: 14.5, lineHeight: 19, fontWeight: '600', color: ink.title, paddingHorizontal: 3 },
});
