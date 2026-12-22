import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type Svg from 'react-native-svg';
import { Key, Keys } from '../hub/Keys';
import { Field, Gold, Note, Quiet, Room } from '../hub/kit';
import { ink } from '../hub/material';
import { sharePicture } from '../hub/picture';
import { useTown } from '../hub/PlaceField';
import { canHear, useEar } from '../hub/senses';
import { H } from '../words/hubs';
import { LETTERS as W } from '../words/letters';
import { Hand } from './Hand';
import { nameOf, wordsIn } from './name';
import { blankOf, plateOf, type Plate } from './plate';
import type { Stroke } from './shapes';
import { Signed, SIGNED } from './Signed';
import { Caption, PEN, Stone, useStoneSize } from './Stone';
import { useBoard } from './useBoard';
import { useTeller } from './useTeller';

/**
 * The first thing anybody wants to write. They say it, compare it with their own document, pour it letter by letter, then
 * whole, and at last on a smooth stone with nothing to follow. That one is theirs.
 */
type Stage = 'ask' | 'check' | 'letters' | 'whole' | 'alone' | 'yours';
const WAITS_MS = 9000;
const EMPTY: readonly Stroke[] = [];

type Props = { name: string; onName: (name: string) => void; /** What they wrote by themselves. */ onWritten: (strokes: readonly Stroke[]) => void; onBack: () => void; onDone: () => void };
export function NameFirst({ name, onName, onWritten, onBack, onDone }: Props) {
  const size = useStoneSize();
  const [town] = useTown();
  const { shown, board } = useBoard();
  const { tell, hush } = useTeller();
  const [stage, setStage] = useState<Stage>(name ? 'check' : 'ask');
  const [draft, setDraft] = useState(name);
  const [typing, setTyping] = useState(false);
  const [part, setPart] = useState(0);
  const [at, setAt] = useState(0);
  const [ready, setReady] = useState(false);
  const [moves, setMoves] = useState(0);
  const [round, setRound] = useState(0);
  const [written, setWritten] = useState<readonly Stroke[]>(EMPTY);
  const picture = useRef<Svg | null>(null);
  const ears = canHear();
  const { listening, problem, start, enough, drop, forgive } = useEar((text) => setDraft(nameOf(text)));

  const full = nameOf(draft);
  const parts = wordsIn(full);
  const word = parts[part] ?? '';
  const letters = [...word];
  const letter = letters[at] ?? '';
  const pen = useMemo(() => plateOf('', size.tall, 'firma'), [size.tall]);
  const entire = useMemo(() => plateOf(full, size.tall), [full, size.tall]);
  const target = useMemo<Plate>(() => (stage === 'whole' ? plateOf(word, size.tall) : plateOf(letter, size.tall)), [letter, round, size.tall, stage, word]);
  const smooth = useMemo<Plate>(() => blankOf(size.tall, PEN), [round, size.tall]);

  /** What is said on each page; the loudspeaker says it again. */
  const speech: Record<Stage, () => string> = {
    ask: () => (ears ? W.askName : W.askNameNoEar),
    check: () => W.checkName(full),
    letters: () => (at === 0 ? W.traceFirst(letter) : W.traceNext(letter)),
    whole: () => W.whole,
    alone: () => W.alone,
    yours: () => W.yours(word),
  };
  const speak = () => tell([{ say: speech[stage]() }]);
  const now = useRef(speak);
  now.current = speak;

  useEffect(() => {
    if (stage === 'ask') board.fill(pen, 1);
    if (stage === 'check') board.fill(entire, 1.2);
    if (stage === 'yours') board.shine();
    if (stage !== 'letters' && stage !== 'whole') now.current();
  }, [board, entire, pen, stage]);
  // A letter, or the whole name: it waits for the finger.
  useEffect(() => {
    if (stage !== 'letters' && stage !== 'whole') return;
    setReady(false);
    now.current();
    board.leave(target, () => {
      board.fill(target, 0);
      board.shine();
      setReady(true);
      tell([{ say: stage === 'whole' ? W.wholeDone(word) : W.traced(letter) }]);
    });
  }, [board, letter, stage, target, tell, word]);
  const waits = (stage === 'letters' || stage === 'whole') && !ready;
  useEffect(() => {
    if (!waits) return undefined;
    const waiting = setTimeout(() => tell([{ say: W.waits }]), WAITS_MS);
    return () => clearTimeout(waiting);
  }, [moves, target, tell, waits]);
  // Heard: it is shown at once, big, to be compared.
  const was = useRef(false);
  useEffect(() => {
    if (was.current && !listening) { if (full) setStage('check'); else tell([{ say: problem ? H.unheard[problem] : W.notHeard }]); }
    was.current = listening;
  }, [full, listening, problem, tell]);

  const onMove = useCallback(() => setMoves((n) => n + 1), []);
  const listen = () => { if (listening) return enough(); hush(); forgive(); setDraft(''); return void start(town?.code); };
  const back = () => {
    hush();
    drop();
    if (stage === 'ask' || stage === 'yours' || (stage === 'check' && name)) return onBack();
    if (stage === 'check') return setStage('ask');
    if (stage === 'letters') return at > 0 ? setAt(at - 1) : setStage('check');
    return setStage(stage === 'whole' ? 'letters' : 'whole');
  };
  const agree = () => { onName(full); setPart(0); setAt(0); setStage('letters'); };
  const goOn = () => {
    hush();
    if (stage === 'letters') return at + 1 < letters.length ? setAt(at + 1) : setStage(letters.length > 1 ? 'whole' : 'alone');
    if (stage === 'whole') return setStage('alone');
    if (stage === 'alone') { onWritten(written); return setStage('yours'); }
    if (part + 1 < parts.length) { setPart(part + 1); setAt(0); setWritten(EMPTY); return setStage('letters'); }
    return onDone();
  };

  const titles: Record<Stage, readonly [string, string]> = {
    ask: [W.nameTitle, W.nameLine], check: [W.checkTitle, W.checkLine], letters: [W.traceTitle, W.traceLine], whole: [W.wholeTitle, W.traceLine], alone: [W.aloneTitle, W.aloneLine], yours: [W.yoursTitle, W.yoursLine],
  };
  const [title, line] = titles[stage];
  const free = stage === 'alone' || stage === 'yours';
  const label = W.stone(stage === 'letters' ? letter : full || '…');
  const hearIt = <Key icon="hear" label={W.hear} onPress={() => now.current()} />;
  const footer: Record<Stage, React.ReactNode> = {
    ask: typing || !ears ? <Gold icon="check" label={W.next} disabled={!full} onPress={() => { setTyping(false); setStage('check'); }} /> : (
      <Keys>{hearIt}<Key large icon={listening ? 'check' : 'mic'} label={listening ? W.enough : W.sayName} onPress={listen} /><Key icon="pencil" label={W.nameField} onPress={() => { drop(); hush(); setTyping(true); }} /></Keys>
    ),
    check: <Keys>{hearIt}<Key large icon="check" label={W.itIs} onPress={agree} /><Key icon="pencil" label={W.fix} onPress={() => { hush(); setTyping(true); setStage('ask'); }} /></Keys>,
    letters: <Keys>{hearIt}<Key large icon="next" label={W.next} disabled={!ready} onPress={goOn} />{ready ? <Key icon="redo" label={W.redo} onPress={() => setRound(round + 1)} /> : <View style={styles.gap} />}</Keys>,
    whole: <Keys>{hearIt}<Key large icon="next" label={W.next} disabled={!ready} onPress={goOn} />{ready ? <Key icon="redo" label={W.redo} onPress={() => setRound(round + 1)} /> : <View style={styles.gap} />}</Keys>,
    alone: <Keys>{hearIt}<Key large icon="check" label={W.finish} disabled={written.length === 0} onPress={goOn} /><Key icon="erase" label={W.wipe} disabled={written.length === 0} onPress={() => { setWritten(EMPTY); setRound(round + 1); }} /></Keys>,
    yours: <Gold icon="next" label={part + 1 < parts.length ? `${W.next}: ${parts[part + 1]}` : W.toLessons} onPress={goOn} />,
  };
  return (
    <Room title={title} onBack={back} page={stage} footer={footer[stage]}
      stage={(
        <Stone size={size} label={label} plate={free ? smooth : shown.plate} gold={shown.gold} seconds={shown.seconds} shines={shown.shines} onFull={free ? undefined : shown.full} onMove={onMove}
          {...(free ? { written, ...(stage === 'alone' ? { onWrite: setWritten } : {}) } : {})} onPress={() => now.current()} />
      )}>
      <Caption>{line}</Caption>
      {stage === 'ask' && (typing || !ears) ? <Field label={W.nameField} hint={W.nameHint} value={draft} onChangeText={setDraft} autoCapitalize="words" autoCorrect={false} autoFocus={typing} /> : null}
      {stage === 'ask' && problem ? <Note tone="warn">{H.unheard[problem]}</Note> : null}
      {stage === 'letters' || stage === 'whole' || stage === 'alone' ? (
        <View style={styles.name} accessibilityLabel={word}>
          {letters.map((one, i) => <Hand key={i} text={one} height={58} tint={stage !== 'letters' || i < at || (i === at && ready) ? ink.gold : i === at ? ink.title : 'rgba(226,231,242,0.26)'} />)}
        </View>
      ) : null}
      {stage === 'yours' ? <Quiet icon="share" label={W.share} onPress={() => void sharePicture(picture, 'mi-nombre', W.shared, SIGNED.width, SIGNED.height)} /> : null}
      {stage === 'yours' ? <View style={styles.unseen} pointerEvents="none"><Signed drawing={picture} strokes={written} /></View> : null}
    </Room>
  );
}

const styles = StyleSheet.create({
  name: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' },
  gap: { width: 60 },
  // Drawn to be sent, not to be looked at here.
  unseen: { position: 'absolute', left: -SIGNED.width * 2, top: 0 },
});
