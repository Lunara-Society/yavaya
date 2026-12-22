import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { tap } from '../hub/feel';
import { Icon } from '../hub/icons';
import { Fact, Gold, Heading, Note, Opens, Quiet, Room, Slab, styles as kit } from '../hub/kit';
import { gold, ink, obsidian, words } from '../hub/material';
import type { ToolProps } from '../hub/registry';
import { useLocal } from '../local/store';
import { LETTERS as W } from '../words/letters';
import { Hand, Picture } from './Hand';
import { Lesson } from './Lesson';
import { ALL_IDS, LESSONS, reviewOf, REVIEW_ID, stepsOf, VOWELS_ID, whole } from './lessons';
import { NameFirst } from './NameFirst';
import { wordsIn } from './name';
import { blankOf, plateOf } from './plate';
import { fitted, type Stroke } from './shapes';
import { Signs } from './Signs';
import { PEN, Stone, useStoneSize } from './Stone';
import { useTeller } from './useTeller';

/**
 * "Aprendé a leer": for a grown person who never learned, or forgot. It is all said out loud, so nothing has to be read to
 * use it; it begins with their own name, and goes on through 28 short lessons. What they do stays on this phone.
 */
type Kept = {
  name: string;
  /** How often each lesson was done. */
  done: Readonly<Record<string, number>>;
  /** Their name as they wrote it, the last time. */
  hand: readonly Stroke[];
};
const START: Kept = { name: '', done: {}, hand: [] };
const NAME = 'nombre';
const SIGNS = 'letreros';
/** So many are known before it is worth asking for them again. */
const ENOUGH = 3;
const SHORT = 0.52;

export function Letters({ with: about, onBack, open }: ToolProps) {
  const [kept, setKept] = useLocal<Kept>('letras', START);
  const [at, setAt] = useState<string | null>(about ?? null);
  const doneIds = Object.keys(kept.done);
  const next = ALL_IDS.find((id) => !kept.done[id]) ?? null;
  const home = () => setAt(null);
  const finish = (id: string) => setKept((before) => ({ ...before, done: { ...before.done, [id]: (before.done[id] ?? 0) + 1 } }));
  // Fixed while it lasts: finishing it must not change what is being asked.
  const time = useRef(0);
  const steps = useMemo(() => {
    if (!at) return [];
    time.current = kept.done[at] ?? 0;
    return at === REVIEW_ID ? reviewOf(doneIds, time.current) : stepsOf(at, time.current);
  }, [at]);

  if (at === NAME) {
    return (
      <NameFirst name={kept.name} onBack={home} onName={(name) => setKept((before) => ({ ...before, name }))} onWritten={(hand) => setKept((before) => ({ ...before, hand }))}
        onDone={() => setAt(next ?? null)} />
    );
  }
  if (at === SIGNS) return <Signs onBack={home} />;
  if (at && steps.length > 0) {
    const after = ALL_IDS[ALL_IDS.indexOf(at) + 1];
    return <Lesson key={at} id={at} steps={steps} onDone={() => finish(at)} onBack={home} {...(after && at !== REVIEW_ID ? { onNext: () => setAt(after) } : {})} />;
  }
  return <Home kept={kept} next={next} onOpen={setAt} onBack={onBack} onPaper={() => open('read')} />;
}

function Home({ kept, next, onOpen, onBack, onPaper }: { kept: Kept; next: string | null; onOpen: (id: string) => void; onBack: () => void; onPaper: () => void }) {
  const size = useStoneSize(SHORT);
  const { tell, hush } = useTeller();
  const [shines, setShines] = useState(0);
  const count = ALL_IDS.filter((id) => kept.done[id]).length;
  const first = wordsIn(kept.name)[0] ?? '';
  const wrote = kept.hand.length > 0;
  const plate = useMemo(() => (wrote ? blankOf(size.tall, PEN, false) : plateOf(first || 'a', size.tall)), [first, size.tall, wrote]);
  // As large as it fits here: it was written on a taller stone.
  const own = useMemo(() => fitted(kept.hand, size.tall), [kept.hand, size.tall]);
  const going = next ? wordOf(next) : '';
  const speech = () => {
    if (!kept.name) return W.hello;
    return next ? W.again(going) : W.allDone;
  };
  const speak = () => tell([{ say: speech(), on: () => setShines((n) => n + 1) }]);
  const now = useRef(speak);
  now.current = speak;
  useEffect(() => now.current(), []);
  const go = (id: string) => { hush(); onOpen(id); };
  const main = () => {
    if (!kept.name) return <Gold icon="letters" label={W.begin} onPress={() => go(NAME)} />;
    return next ? <Gold icon="next" label={W.goOn(going)} onPress={() => go(next)} /> : <Gold icon="redo" label={W.practise} onPress={() => go(REVIEW_ID)} />;
  };
  return (
    <Room title={W.title} line={W.line} onBack={() => { hush(); onBack(); }} footer={main()}
      action={(
        <Pressable accessibilityRole="button" accessibilityLabel={W.hearPage} hitSlop={8} onPressIn={tap} onPress={speak} style={({ pressed }) => [obsidian, styles.speaker, pressed && kit.quietDown]}>
          <Icon name="hear" size={24} tint={ink.gold} weight={1.8} />
        </Pressable>
      )}
      stage={<Stone size={size} plate={plate} gold={plate.ends.at(-1) ?? { stroke: 0, at: 0 }} seconds={1.1} shines={shines} label={W.stone(first || 'a')} onPress={() => go(NAME)} {...(wrote ? { written: own.strokes, pen: PEN * own.by } : {})} />}>
      {kept.name ? <Text style={[words.label, styles.under]}>{W.nameAgain}</Text> : null}
      {count >= ENOUGH && next ? <Quiet icon="redo" label={W.practise} onPress={() => go(REVIEW_ID)} /> : null}

      <Heading>{W.path}</Heading>
      <Text style={words.soft}>{W.progress(count, ALL_IDS.length)}</Text>
      <View style={styles.path}>
        <Cell id={VOWELS_ID} label={W.vowels} kept={kept} next={next} onOpen={go}><Hand text="aeiou" height={34} tint={tintOf(VOWELS_ID, kept, next)} weight={0.2} /></Cell>
        {LESSONS.map(({ id, picture }) => <Cell key={id} id={id} label={wordOf(id)} kept={kept} next={next} onOpen={go}><Picture name={picture} size={46} tint={tintOf(id, kept, next)} weight={1.9} /></Cell>)}
      </View>

      <Slab label={W.signs} onPress={() => go(SIGNS)}>
        <View style={styles.row}>
          <View style={kit.grow}>
            <Text style={words.heading}>{W.signs}</Text>
            <Text style={words.soft}>{W.signsLine}</Text>
          </View>
          <Icon name="next" size={22} tint={ink.gold} />
        </View>
      </Slab>
      <Quiet icon="read" label={W.paper} onPress={() => { hush(); onPaper(); }} />
      <Opens icon="company" label={W.helper}>
        {W.helperLines.map((line, i) => <Fact key={line} name={String(i + 1)} value={line} />)}
      </Opens>
      <Note>{W.voiceNote}</Note>
      <Text style={words.label}>{W.sources}</Text>
    </Room>
  );
}

const wordOf = (id: string): string => { const found = LESSONS.find((one) => one.id === id); return found ? whole(found.word) : W.vowels.toLowerCase(); };
const DIM = 'rgba(226,231,242,0.44)';
function tintOf(id: string, kept: Kept, next: string | null): string {
  if (kept.done[id]) return ink.gold;
  return id === next ? ink.title : DIM;
}
function Cell({ id, label, kept, next, onOpen, children }: { id: string; label: string; kept: Kept; next: string | null; onOpen: (id: string) => void; children: React.ReactNode }) {
  const finished = Boolean(kept.done[id]);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={W.lesson(label, finished)} onPressIn={tap} onPress={() => onOpen(id)} style={({ pressed }) => [obsidian, styles.cell, id === next && styles.now, pressed && styles.down]}>
      <View style={styles.drawing}>{children}</View>
      {id === VOWELS_ID ? null : <Hand text={label} height={23} tint={tintOf(id, kept, next)} weight={0.2} />}
      {finished ? <View style={[gold, styles.mark]} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  speaker: { width: 48, height: 48, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  under: { textAlign: 'center', marginTop: -4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  path: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  cell: { flexGrow: 1, flexBasis: '29%', maxWidth: '32%', height: 104, borderRadius: 18, alignItems: 'center', justifyContent: 'center', gap: 5 },
  now: { boxShadow: '0 0 0 1.5px rgba(221,187,121,0.85), 0 10px 20px rgba(0,0,0,0.5)' },
  down: { transform: [{ scale: 0.97 }] },
  drawing: { height: 48, justifyContent: 'center' },
  mark: { position: 'absolute', bottom: 0, left: '30%', right: '30%', height: 3, borderTopLeftRadius: 3, borderTopRightRadius: 3 },
});
