import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { tap } from '../hub/feel';
import { Icon } from '../hub/icons';
import { Gold, Heading, Quiet, Rise, Room, Slab, styles as kit } from '../hub/kit';
import { gold, ink, obsidian, words } from '../hub/material';
import { canHear, useEar } from '../hub/senses';
import { AID, GUIDES, type Group, type Topic } from '../words/aid';
import { TOPICS, topicOf, type Note } from './aidFacts';
import { AidNotes } from './AidNotes';
import { dial } from './AidParts';
import { PICTURES } from './aidPictures';
import type { Country } from './emergencyNumbers';

/** What happened? Three that cannot wait, large; the others by how they came; and for who cannot look, saying it is enough. */
const REST: readonly Group[] = ['sudden', 'accident', 'animal', 'ill'];
const NOW = TOPICS.filter((topic) => GUIDES[topic].group === 'now');

type Props = { country: Country; notes: readonly Note[]; onForget: () => void; onPick: (topic: Topic) => void; onPractise: () => void; onBack: () => void };

export function AidList({ country, notes, onForget, onPick, onPractise, onBack }: Props) {
  const number = country.urgent[0]!.number;
  return (
    <Room title={AID.title} line={AID.line} onBack={onBack} footer={<Ask number={number} place={country.code} onPick={onPick} />}>
      <AidNotes notes={notes} onForget={onForget} />
      {NOW.map((topic, order) => <Rise key={topic} order={order}><Wide topic={topic} large onPress={() => onPick(topic)} /></Rise>)}
      {REST.map((group) => <Together key={group} group={group} onPick={onPick} />)}
      <View style={styles.group}>
        <Heading>{AID.practice}</Heading>
        <Text style={words.soft}>{AID.practiceLine}</Text>
        <Quiet label={AID.practice} icon="heart" onPress={onPractise} />
      </View>
      <Text style={words.label}>{AID.basis}</Text>
    </Room>
  );
}

/** Two and two; one that is left over takes the whole width. */
function Together({ group, onPick }: { group: Group; onPick: (topic: Topic) => void }) {
  const mine = TOPICS.filter((topic) => GUIDES[topic].group === group);
  const [paired, alone] = mine.length % 2 === 0 ? [mine, null] : [mine.slice(0, -1), mine.at(-1)!];
  return (
    <View style={styles.group}>
      <Heading>{AID.groups[group]}</Heading>
      <View style={styles.tiles}>{paired.map((topic) => <Tile key={topic} topic={topic} onPress={() => onPick(topic)} />)}</View>
      {alone ? <Wide topic={alone} onPress={() => onPick(alone)} /> : null}
    </View>
  );
}

function Wide({ topic, large = false, onPress }: { topic: Topic; large?: boolean; onPress: () => void }) {
  const { title, line } = GUIDES[topic];
  return (
    <Slab label={`${title}. ${line}`} onPress={onPress} style={styles.wide}>
      <Image source={PICTURES[topic]} resizeMode="cover" style={styles.beside} accessibilityIgnoresInvertColors />
      <View style={styles.told}>
        <Text style={large ? styles.large : styles.name}>{title}</Text>
        <Text style={large ? words.soft : words.label}>{line}</Text>
      </View>
    </Slab>
  );
}

function Tile({ topic, onPress }: { topic: Topic; onPress: () => void }) {
  const { title, line } = GUIDES[topic];
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${title}. ${line}`} onPressIn={tap} onPress={onPress} style={({ pressed }) => [obsidian, styles.tile, pressed && styles.down]}>
      <View style={styles.top}>
        <Image source={PICTURES[topic]} resizeMode="cover" style={styles.fill} accessibilityIgnoresInvertColors />
        <View pointerEvents="none" style={styles.fade} />
      </View>
      <View style={styles.named}>
        <Text style={styles.name}>{title}</Text>
        <Text style={words.label}>{line}</Text>
      </View>
    </Pressable>
  );
}

/** Under the thumb: the ambulance, and saying what happened. What is heard opens its guide by itself. */
function Ask({ number, place, onPick }: { number: string; place: string; onPick: (topic: Topic) => void }) {
  const [said, setSaid] = useState('');
  const { listening, start, enough, drop } = useEar((text) => {
    setSaid(text);
    const topic = topicOf(text);
    if (topic) { drop(); onPick(topic); }
  });
  const hears = canHear();
  const listen = () => { tap(); if (listening) return enough(); setSaid(''); return void start(`ca.${place}`); };
  return (
    <>
      {listening || said ? <Text accessibilityLiveRegion="polite" style={[words.body, styles.said]}>{said || AID.telling}{listening || !said ? '' : `. ${AID.untold}`}</Text> : null}
      <View style={styles.under}>
        <View style={kit.grow}><Gold label={AID.call(number)} icon="phone" onPress={() => void dial(number)} /></View>
        {hears ? (
          <Pressable accessibilityRole="button" accessibilityLabel={AID.tell} onPress={listen} style={({ pressed }) => [listening ? gold : obsidian, styles.mic, pressed && styles.down]}>
            <Icon name={listening ? 'square' : 'mic'} size={25} tint={listening ? ink.onGold : ink.gold} weight={1.9} />
          </Pressable>
        ) : null}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  wide: { padding: 0, minHeight: 124, flexDirection: 'row' },
  beside: { position: 'absolute', right: 0, top: 0, bottom: 0, width: '52%', height: '100%' },
  fill: { width: '100%', height: '100%' },
  told: { flex: 1, justifyContent: 'center', gap: 4, paddingLeft: 18, paddingVertical: 16, paddingRight: '48%' },
  large: { fontFamily: 'serif', fontSize: 24, lineHeight: 29, color: ink.title },
  group: { gap: 12, marginTop: 6 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  tile: { flexBasis: '44%', flexGrow: 1, overflow: 'hidden' },
  top: { height: 112, backgroundColor: '#05070B' },
  fade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 34, backgroundImage: 'linear-gradient(0deg, #10141C 0%, rgba(16,20,28,0) 100%)' },
  named: { paddingHorizontal: 13, paddingBottom: 13, paddingTop: 4, gap: 2 },
  name: { fontSize: 17, lineHeight: 22, fontWeight: '600', color: ink.title },
  down: { opacity: 0.82 },
  said: { textAlign: 'center' },
  under: { flexDirection: 'row', gap: 10 },
  mic: { width: 58, minHeight: 56, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
});
