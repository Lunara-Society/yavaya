import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { done, press, tap } from '../hub/feel';
import { Icon } from '../hub/icons';
import { Field, Heading, Quiet, Rise, Room, Switch, styles as kit } from '../hub/kit';
import { ink, obsidian, words } from '../hub/material';
import type { ToolProps } from '../hub/registry';
import { useVoice } from '../hub/voice';
import { useLocal } from '../local/store';
import { H } from '../words/hubs';
import { PHRASES, SPEAK as W, type Phrase } from '../words/salud';

/**
 * "Hablá por mí": for who cannot speak, does not hear, or is in a hospital that speaks another
 * language. A phrase is said by the phone's own voice and fills the screen, turned to whoever is
 * across the desk.
 */
const MOST_OWN = 30;
/** Letters that fit at each size, largest first: the phrase is as big as the screen lets it be. */
const SIZES = [[14, 92], [34, 66], [70, 50], [140, 38], [Infinity, 28]] as const;
const sizeFor = (text: string) => SIZES.find(([letters]) => text.length <= letters)![1];

export function Speak({ onBack }: ToolProps) {
  const voice = useVoice();
  const [english, setEnglish] = useLocal('hablar-ingles', false);
  const [own, setOwn] = useLocal<string[]>('frases', []);
  const [text, setText] = useState('');
  const [shown, setShown] = useState<Phrase | null>(null);
  const say = (phrase: Phrase) => {
    press();
    setShown(phrase);
    voice.say(english && phrase.en ? phrase.en : phrase.es, english && phrase.en ? 'en-US' : 'es');
  };
  const typed = text.trim();
  const keep = () => { setOwn((before) => [typed, ...before.filter((item) => item !== typed)].slice(0, MOST_OWN)); setText(''); done(); };
  return (
    <Room title={W.title} line={W.line} onBack={onBack}>
      <Switch label={W.english} hint={W.englishHint} value={english} onChange={setEnglish} />
      <View style={styles.own}>
        <Field label={W.own} value={text} onChangeText={setText} placeholder={W.ownPlaceholder} multiline maxLength={240} />
        {typed ? (
          <View style={kit.pair}>
            <View style={kit.grow}><Quiet label={W.sayOwn} icon="voice" onPress={() => say({ es: typed, en: '' })} /></View>
            <View style={kit.grow}><Quiet label={W.keep} icon="plus" onPress={keep} /></View>
          </View>
        ) : null}
      </View>
      {own.length ? <Group title={W.mine} phrases={own.map((es) => ({ es, en: '' }))} say={say} remove={(es) => setOwn((before) => before.filter((item) => item !== es))} /> : null}
      {PHRASES.map((group, index) => <Rise key={group.title} order={index}><Group title={group.title} phrases={group.phrases} say={say} /></Rise>)}
      <Text style={words.label}>{W.voiceNote}</Text>
      <Large phrase={shown} english={english} onClose={() => { voice.hush(); setShown(null); }} again={say} />
    </Room>
  );
}

function Group({ title, phrases, say, remove }: { title: string; phrases: readonly Phrase[]; say: (phrase: Phrase) => void; remove?: (es: string) => void }) {
  return (
    <View style={styles.group}>
      <Heading>{title}</Heading>
      <View style={styles.wall}>
        {phrases.map((phrase) => (
          <Pressable key={phrase.es} accessibilityRole="button" accessibilityLabel={phrase.es} onPress={() => say(phrase)} onLongPress={remove ? () => remove(phrase.es) : undefined}
            style={({ pressed }) => [obsidian, styles.brick, pressed && styles.brickDown]}>
            <Text style={styles.phrase}>{phrase.es}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

/** The phrase as large as it fits, dark on paper, and upside down when the phone lies between two people. */
function Large({ phrase, english, onClose, again }: { phrase: Phrase | null; english: boolean; onClose: () => void; again: (phrase: Phrase) => void }) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [turned, setTurned] = useState(false);
  const main = phrase ? (english && phrase.en ? phrase.en : phrase.es) : '';
  const size = Math.min(sizeFor(main), width / 5);
  return (
    <Modal visible={phrase !== null} animationType="fade" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <Pressable accessibilityRole="button" accessibilityLabel={H.close} onPress={onClose} style={[styles.paper, { paddingTop: insets.top + 20, paddingBottom: insets.bottom + 100 }]}>
        <View style={turned && styles.turned}>
          <Text style={[styles.large, { fontSize: size, lineHeight: size * 1.16 }]}>{main}</Text>
          {english && phrase?.en ? <Text style={styles.under}>{phrase.es}</Text> : null}
        </View>
      </Pressable>
      <View style={[styles.controls, { bottom: insets.bottom + 18 }]}>
        <Paper label={W.turn} icon="swap" onPress={() => { tap(); setTurned((now) => !now); }} />
        <Paper label={W.again} icon="voice" onPress={() => { if (phrase) again(phrase); }} />
      </View>
    </Modal>
  );
}

const Paper = ({ label, icon, onPress }: { label: string; icon: 'swap' | 'voice'; onPress: () => void }) => (
  <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.control, pressed && styles.controlDown]}>
    <Icon name={icon} size={24} tint="#3A2D12" weight={1.8} />
    <Text style={styles.controlText}>{label}</Text>
  </Pressable>
);

const styles = StyleSheet.create({
  own: { gap: 12 },
  group: { gap: 12 },
  wall: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  brick: { borderRadius: 16, paddingVertical: 15, paddingHorizontal: 17, minHeight: 54, justifyContent: 'center', maxWidth: '100%' },
  brickDown: { transform: [{ scale: 0.975 }], backgroundColor: '#1D222D' },
  phrase: { fontSize: 18, lineHeight: 25, color: ink.title },
  paper: { flex: 1, backgroundColor: '#F5F0E4', justifyContent: 'center', paddingHorizontal: 26 },
  turned: { transform: [{ rotate: '180deg' }] },
  large: { color: '#15110A', fontWeight: '700', letterSpacing: -0.3 },
  under: { color: '#6A5B3A', fontSize: 22, lineHeight: 30, marginTop: 18 },
  controls: { position: 'absolute', left: 18, right: 18, flexDirection: 'row', gap: 10 },
  control: { flex: 1, minHeight: 66, borderRadius: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: 14, backgroundColor: '#E7DEC9', boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.8), 0 8px 16px rgba(80,58,20,0.18)' },
  controlDown: { backgroundColor: '#DACEB3' },
  controlText: { fontSize: 16, lineHeight: 21, color: '#3A2D12', fontWeight: '600', flexShrink: 1 },
});
