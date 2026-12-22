import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { done, tap, wrong } from '../hub/feel';
import type { IconName } from '../hub/icons';
import { ink, words as type } from '../hub/material';
import { canHear, useEar } from '../hub/senses';
import { useTown } from '../hub/PlaceField';
import { H } from '../words/hubs';
import { LETTERS as W } from '../words/letters';
import { partsOf, pictureOf, whole, type Step } from './lessons';
import { plateOf, type Plate } from './plate';
import { heardOf, wasHeard } from './sound';
import { Tile, Tiles, type TileState } from './Tile';
import type { Board } from './useBoard';
import { SLOW, type Said } from './useTeller';

/** One thing that is asked. It puts on the stone what it needs, says it, and tells when it is done. */
export type Extra = { icon: IconName; label: string; onPress: () => void; /** It is what is to be done now, so it is the gold one. */ first: boolean };
export type StepProps<K extends Step['kind']> = {
  step: Extract<Step, { kind: K }>;
  tall: number;
  board: Board;
  tell: (lines: readonly Said[], then?: () => void) => void;
  hush: () => void;
  /** It can go on. */
  onReady: () => void;
  /** What the loudspeaker says while this is asked, and what else can be touched below. */
  onHear: (hear: () => void) => void;
  onExtra: (extra: Extra | null) => void;
  /** The first of its kind: it is explained. */
  first: boolean;
  /** Counted from the start, to say things in another way each time. */
  number: number;
};
const praise = (number: number): string => W.right[number % W.right.length]!;
/** Said by itself when the step begins, and again when the loudspeaker is touched. */
function useAsk(ask: () => void, onHear: (hear: () => void) => void): void {
  const now = useRef(ask);
  now.current = ask;
  useEffect(() => { onHear(() => now.current()); now.current(); }, [onHear]);
}

export function VowelStep({ step: { vowel }, tall, board, tell, onReady, onHear }: StepProps<'vowel'>) {
  const plate = useMemo(() => plateOf(vowel.letter, tall, vowel.picture), [tall, vowel]);
  useAsk(() => {
    board.show(plate, 0, 0.9);
    tell([{ say: W.vowel(vowel.word, vowel.letter), rest: 250 }, { say: vowel.letter, rate: SLOW, on: () => board.fill(plate) }], onReady);
  }, onHear);
  return null;
}

export function MeetStep({ step: { word, picture, sign }, tall, board, tell, onReady, onHear }: StepProps<'meet'>) {
  const plate = useMemo(() => plateOf(word, tall, picture), [picture, tall, word]);
  useAsk(() => {
    board.show(plate, 0, 0.9);
    tell([
      { say: whole(word), rest: 450 },
      ...partsOf(word).map((part, i): Said => ({ say: part, rate: SLOW, on: () => board.show(plate, i + 1), rest: 220 })),
      { say: whole(word), on: board.shine, rest: 350 },
      { say: W.tip(sign) },
    ], onReady);
  }, onHear);
  return null;
}

/** After so long without gold, it is said where to begin. */
const WAITS_MS = 9000;
export function TraceStep({ step: { letter }, tall, board, tell, onReady, onHear, onExtra, first, moves }: StepProps<'trace'> & { /** Counted up each time the gold goes on. */ moves: number }) {
  const [again, setAgain] = useState(0);
  const [full, setFull] = useState(false);
  // Written again, it is another stone.
  const plate = useMemo<Plate>(() => plateOf(letter, tall), [again, letter, tall]);
  useEffect(() => {
    setFull(false);
    onExtra(null);
    board.leave(plate, () => {
      setFull(true);
      board.fill(plate, 0);
      board.shine();
      tell([{ say: W.traced(letter) }]);
      onReady();
      onExtra({ icon: 'redo', label: W.redo, onPress: () => setAgain((n) => n + 1), first: false });
    });
  }, [board, letter, onExtra, onReady, plate, tell]);
  useAsk(() => tell([{ say: first ? W.traceFirst(letter) : W.traceNext(letter) }]), onHear);
  useEffect(() => {
    if (full) return undefined;
    const waiting = setTimeout(() => tell([{ say: W.waits }]), WAITS_MS);
    return () => clearTimeout(waiting);
  }, [full, moves, plate, tell]);
  return null;
}

export function FamilyStep({ step: { parts }, tall, board, tell, onReady, onHear }: StepProps<'family'>) {
  const [at, setAt] = useState(-1);
  const plates = useMemo(() => parts.map((part) => plateOf(part, tall)), [parts, tall]);
  const one = (i: number): Said => ({ say: parts[i]!, rate: SLOW, on: () => { setAt(i); board.fill(plates[i]!); }, rest: 420 });
  useAsk(() => tell([{ say: W.family, rest: 200 }, ...parts.map((_, i) => one(i))], () => { setAt(-1); onReady(); }), onHear);
  return (
    <Tiles>
      {parts.map((part, i) => <Tile key={part} text={part} label={part} state={at === i ? 'lit' : 'plain'} height={72} letters={40} onPress={() => { onReady(); tell([one(i)], () => setAt(-1)); }} />)}
    </Tiles>
  );
}

const WORDS_FROM = 5;
export function WhichStep({ step: { ask, of }, tall, board, tell, onReady, onHear, number }: StepProps<'which'>) {
  const [missed, setMissed] = useState<readonly string[]>([]);
  const [found, setFound] = useState(false);
  const speaker = useMemo(() => plateOf('', tall, 'oir'), [tall]);
  const said = whole(ask);
  const letter = said.length === 1;
  useAsk(() => { if (!found) board.fill(speaker, 0.6); tell([{ say: letter ? W.whichLetter(said) : W.which(said) }]); }, onHear);
  const choose = (choice: string) => {
    if (found) return tell([{ say: whole(choice) }]);
    if (choice !== ask) {
      wrong();
      setMissed((before) => [...before, choice]);
      return tell([{ say: letter ? W.notThatLetter(choice, said) : W.notThat(whole(choice), said) }]);
    }
    done();
    setFound(true);
    board.fill(plateOf(ask, tall));
    tell([{ say: `${praise(number)} ${letter ? said : whole(ask)}.` }]);
    return onReady();
  };
  const stateOf = (choice: string): TileState => (found && choice === ask ? 'right' : missed.includes(choice) || found ? 'off' : 'plain');
  const down = of.some((choice) => whole(choice).length >= WORDS_FROM);
  return (
    <Tiles down={down}>
      {of.map((choice) => <Tile key={choice} text={whole(choice)} label={whole(choice)} state={stateOf(choice)} height={down ? 66 : 88} letters={down ? 44 : 58} onPress={() => choose(choice)} />)}
    </Tiles>
  );
}

export function BuildStep({ step: { word, tiles }, tall, board, tell, onReady, onHear, number }: StepProps<'build'>) {
  const parts = partsOf(word);
  const [placed, setPlaced] = useState<readonly number[]>([]);
  const [no, setNo] = useState<number | null>(null);
  const plate = useMemo(() => plateOf(word, tall), [tall, word]);
  const all = placed.length === parts.length;
  useAsk(() => { board.show(plate, placed.length === 0 ? -1 : placed.length); tell([{ say: all ? whole(word) : placed.length === 0 ? W.build(whole(word)) : whole(word) }]); }, onHear);
  const choose = (i: number) => {
    const wanted = parts[placed.length];
    if (tiles[i] !== wanted) {
      wrong();
      setNo(i);
      return tell([{ say: W.notThat(tiles[i]!, wanted ?? '') }], () => setNo(null));
    }
    const next = [...placed, i];
    setPlaced(next);
    board.show(plate, next.length);
    if (next.length < parts.length) { tap(); return tell([{ say: wanted!, rate: SLOW }]); }
    done();
    tell([{ say: wanted!, rate: SLOW, rest: 260 }, { say: `${whole(word)}. ${praise(number)}`, on: board.shine }]);
    return onReady();
  };
  return (
    <Tiles>
      {tiles.map((part, i) => <Tile key={`${part}${i}`} text={part} label={part} state={placed.includes(i) ? 'right' : no === i || all ? 'off' : 'plain'} height={84} letters={50} onPress={() => choose(i)} />)}
    </Tiles>
  );
}

/** Something read aloud: the ear, and what is touched to begin and to end. */
type Reading = { hush: () => void; onExtra: (extra: Extra | null) => void; ready: boolean; onNothing: (why: string) => void };
function useReading(onHeard: (text: string) => void, { hush, onExtra, ready, onNothing }: Reading) {
  const [town] = useTown();
  const { listening, problem, start, enough, drop, forgive } = useEar(onHeard);
  const press = useCallback(() => {
    if (listening) return enough();
    hush();
    forgive();
    return void start(town?.code);
  }, [enough, forgive, hush, listening, start, town?.code]);
  const ears = canHear();
  // Nothing came: it is said, and nobody has to stay here for it.
  const told = useRef(onNothing);
  told.current = onNothing;
  useEffect(() => { if (problem) told.current(H.unheard[problem]); }, [problem]);
  useEffect(() => onExtra(ears ? { icon: listening ? 'check' : 'mic', label: listening ? W.enough : W.speak, onPress: press, first: !ready } : null), [ears, listening, onExtra, press, ready]);
  return { listening, problem, drop };
}

export function ReadStep({ step: { word }, tall, board, tell, hush, onReady, onHear, onExtra, first, number }: StepProps<'read'>) {
  const plate = useMemo(() => plateOf(word, tall), [tall, word]);
  const [ready, setReady] = useState(false);
  const written = whole(word);
  const right = useRef(false);
  const finish = () => { setReady(true); onReady(); };
  /** The phone reads it, syllable by syllable, and the gold goes with it. */
  const read = (before?: Said) => {
    board.show(plate);
    tell([...(before ? [before] : []), ...partsOf(word).map((part, i): Said => ({ say: part, rate: SLOW, on: () => board.show(plate, i + 1), rest: 200 })), { say: written }], finish);
  };
  const { listening, problem, drop } = useReading((text) => {
    if (right.current || !wasHeard(written, text)) return;
    right.current = true;
    drop();
    done();
    board.fill(plate);
    tell([{ say: W.readRight(written), on: board.shine }]);
    finish();
  }, { hush, onExtra, ready, onNothing: (why) => { tell([{ say: why }, { say: W.orHear }]); finish(); } });
  // It listened, and that was not it.
  const was = useRef(false);
  useEffect(() => {
    if (was.current && !listening && !right.current && !problem) read({ say: W.readAgain(written), rest: 200 });
    if (listening) { right.current = false; board.show(plate); }
    was.current = listening;
  }, [listening]);
  const asked = useRef(false);
  useAsk(() => {
    if (asked.current) { drop(); read(); return; }
    asked.current = true;
    board.show(plate);
    tell([{ say: first || !canHear() ? (canHear() ? W.read : W.readNoEar) : number % 2 === 0 ? W.readNext : W.speak }]);
  }, onHear);
  return <Heard listening={listening} />;
}

export function MeanStep({ step: { word, of }, tall, board, tell, onReady, onHear, number }: StepProps<'mean'>) {
  const [missed, setMissed] = useState<readonly string[]>([]);
  const [found, setFound] = useState<string | null>(null);
  const plate = useMemo(() => plateOf(word, tall), [tall, word]);
  useAsk(() => { if (!found) board.fill(plate); tell([{ say: found ? whole(word) : W.mean }]); }, onHear);
  const right = useMemo(() => pictureOf(word), [word]);
  return (
    <Tiles>
      {of.map((picture) => (
        <Tile key={picture} picture={picture} label={picture} height={104} state={found === picture ? 'right' : found || missed.includes(picture) ? 'off' : 'plain'} onPress={() => {
          if (picture !== right) { wrong(); setMissed((before) => [...before, picture]); tell([{ say: W.notMean }]); return; }
          done();
          setFound(picture);
          board.fill(plateOf(word, tall, picture), 0.9);
          tell([{ say: `${praise(number)} ${whole(word)}.` }]);
          onReady();
        }} />
      ))}
    </Tiles>
  );
}

export function LineStep({ step: { line }, tall, board, tell, hush, onReady, onHear, onExtra, plate: shown }: StepProps<'line'> & { /** What the lesson is about, in gold above it. */ plate: Plate | null }) {
  const pieces = line.split(' ');
  const [lit, setLit] = useState<readonly boolean[]>(() => pieces.map(() => false));
  const [ready, setReady] = useState(false);
  const finish = () => { setReady(true); onReady(); };
  const all = useRef(false);
  const { listening, problem, drop } = useReading((text) => {
    const caught = heardOf(line, text);
    setLit((before) => before.map((was, i) => was || caught[i]!));
    if (all.current || !caught.every(Boolean)) return;
    all.current = true;
    drop();
    done();
    board.shine();
    tell([{ say: `${line} ${W.right[2]}` }]);
    finish();
  }, { hush, onExtra, ready, onNothing: (why) => { tell([{ say: why }, { say: W.orHear }]); finish(); } });
  /** Read by the phone, word by word. */
  const read = () => {
    const at = { now: -1 };
    setLit(pieces.map(() => false));
    tell(pieces.map((piece): Said => ({ say: piece, rate: SLOW, on: () => { at.now += 1; const { now } = at; setLit(pieces.map((_, i) => i === now)); }, rest: 60 })), () => { setLit(pieces.map(() => true)); finish(); });
  };
  const was = useRef(false);
  useEffect(() => {
    if (listening) all.current = false;
    if (was.current && !listening && !all.current && !problem) finish();
    was.current = listening;
  }, [listening]);
  const asked = useRef(false);
  useAsk(() => {
    if (asked.current) { drop(); read(); return; }
    asked.current = true;
    if (shown) board.fill(shown, 0.6);
    tell([{ say: canHear() ? W.lineAsk : W.lineAskNoEar }]);
  }, onHear);
  return (
    <View style={styles.line}>
      <View style={styles.pieces}>
        {pieces.map((piece, i) => (
          <Pressable key={i} accessibilityRole="button" accessibilityLabel={W.wordOf(piece)} onPressIn={tap} onPress={() => { drop(); tell([{ say: piece, rate: SLOW }]); }}>
            <Text style={[styles.piece, lit[i] && styles.lit]}>{piece}</Text>
          </Pressable>
        ))}
      </View>
      <Heard listening={listening} />
    </View>
  );
}

function Heard({ listening, children }: { listening: boolean; children?: ReactNode }) {
  return <View style={styles.heard} accessibilityLiveRegion="polite">{listening ? <Text style={type.soft}>{W.listening}</Text> : children}</View>;
}

const styles = StyleSheet.create({
  heard: { minHeight: 26, alignItems: 'center', justifyContent: 'center' },
  line: { gap: 8 },
  pieces: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: 12, rowGap: 4 },
  // As in a book, not as a hand writes: this is what is met outside.
  piece: { fontSize: 32, lineHeight: 44, color: ink.title, fontWeight: '500' },
  lit: { color: ink.gold, textShadowColor: 'rgba(221,187,121,0.35)', textShadowRadius: 10 },
});
