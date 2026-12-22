import { useCallback, useEffect, useMemo, useRef, useState, type ComponentType } from 'react';
import { StyleSheet, View } from 'react-native';
import { done } from '../hub/feel';
import { Key, Keys } from '../hub/Keys';
import { Quiet, Rise, Room } from '../hub/kit';
import { gold, recess } from '../hub/material';
import { canHear } from '../hub/senses';
import { LETTERS as W } from '../words/letters';
import { LESSONS, lessonOf, VOWELS_ID, whole, type Step } from './lessons';
import { plateOf, type Plate } from './plate';
import { Caption, Stone, useStoneSize } from './Stone';
import { BuildStep, FamilyStep, LineStep, MeanStep, MeetStep, ReadStep, TraceStep, VowelStep, WhichStep, type Extra, type StepProps } from './steps';
import { useBoard } from './useBoard';
import { useTeller } from './useTeller';

/** One lesson: the stone never leaves, and under it changes only what is asked. Three signs below: hear it, go on, and what this step needs. */
const TITLES: Record<Step['kind'], string> = {
  vowel: W.meetTitle, meet: W.meetTitle, trace: W.traceTitle, family: W.familyTitle, which: W.whichTitle, build: W.buildTitle, read: W.readTitle, mean: W.meanTitle, line: W.lineTitle,
};
const LINES = { trace: W.traceLine, family: W.familyLine, which: W.whichLine, build: W.buildLine, mean: W.meanLine, line: W.lineLine } as const;
/** What is said, written small for who sits beside them, or cannot hear. It never tells the answer. */
function captionOf(step: Step): string {
  if (step.kind === 'vowel') return W.vowelLine(step.vowel.word, step.vowel.letter);
  if (step.kind === 'meet') return W.tip(step.sign);
  if (step.kind === 'read') return canHear() ? W.readLine : W.readLineNoEar;
  if (step.kind === 'line' && !canHear()) return W.readLineNoEar;
  return LINES[step.kind];
}

/** What every kind is given; each takes what it needs. */
type Asks = StepProps<Step['kind']> & { moves: number; plate: Plate | null };
const STEPS: { [K in Step['kind']]: ComponentType<StepProps<K> & { moves: number; plate: Plate | null }> } = {
  vowel: VowelStep, meet: MeetStep, trace: TraceStep, family: FamilyStep, which: WhichStep, build: BuildStep, read: ReadStep, mean: MeanStep, line: LineStep,
};
/** What is said when it is over, where it is not simply what was learned to read. */
const LAST = 'last';
const FAREWELLS: Record<string, readonly [said: string, shown: string]> = { [VOWELS_ID]: [W.endVowels, W.endVowelsLine], [LAST]: [W.lastLesson, W.endTitle] };

type Props = { id: string; steps: readonly Step[]; /** All of it was done. */ onDone: () => void; onBack: () => void; /** To the lesson that follows, when there is one. */ onNext?: () => void };
export function Lesson({ id, steps, onDone, onBack, onNext }: Props) {
  const size = useStoneSize();
  const { shown, board } = useBoard();
  const { tell, hush } = useTeller();
  const [at, setAt] = useState(0);
  const [ready, setReady] = useState(false);
  const [moves, setMoves] = useState(0);
  const [extra, setExtra] = useState<Extra | null>(null);
  const again = useRef<() => void>(() => undefined);
  const onHear = useCallback((hear: () => void) => { again.current = hear; }, []);
  const onReady = useCallback(() => setReady(true), []);
  const onMove = useCallback(() => setMoves((n) => n + 1), []);

  const lesson = lessonOf(id);
  const own = useMemo(() => (lesson ? plateOf(lesson.word, size.tall, lesson.picture) : null), [lesson, size.tall]);
  const step = steps[at];
  const over = !step;
  const goOn = () => {
    hush();
    setReady(false);
    setExtra(null);
    setAt(at + 1);
  };

  const learned = useMemo(() => (lesson ? lesson.words.map(whole) : [...new Set(steps.flatMap((one) => (one.kind === 'read' ? [whole(one.word)] : [])))]), [lesson, steps]);
  const last = id === LESSONS.at(-1)?.id;
  const special = FAREWELLS[last ? LAST : id];
  const [farewell, farewellLine] = special ?? [W.end(learned), W.endLine(learned)];
  const finished = useRef(onDone);
  finished.current = onDone;
  useEffect(() => {
    if (!over) return;
    done();
    finished.current();
    const ends = own ?? plateOf(id === VOWELS_ID ? 'aeiou' : 'sí', size.tall);
    again.current = () => tell([{ say: farewell }]);
    board.fill(ends, 0.9);
    tell([{ say: farewell, on: board.shine }]);
  }, [board, farewell, id, over, own, size.tall, tell]);

  const before = steps.slice(0, at);
  const first = step !== undefined && !before.some(({ kind }) => kind === step.kind);
  const Asked = step ? (STEPS[step.kind] as ComponentType<Asks>) : null;
  const title = step ? TITLES[step.kind] : W.endTitle;
  const next = over ? onNext ?? onBack : goOn;
  // Only one thing is gold: what this step waits for, or going on.
  const leads = extra?.first ? extra : null;
  return (
    <Room title={title} onBack={onBack} page={String(at)} action={<Progress share={steps.length === 0 ? 1 : at / steps.length} />}
      stage={(
        <Stone size={size} plate={shown.plate} gold={shown.gold} seconds={shown.seconds} shines={shown.shines} onFull={shown.full} onMove={onMove} label={W.stone(step && 'letter' in step ? step.letter : lesson ? whole(lesson.word) : '')}
          onPress={() => again.current()} />
      )}
      footer={(
        <Keys>
          <Key icon="hear" label={W.hear} onPress={() => again.current()} />
          {leads ? <Key large icon={leads.icon} label={leads.label} onPress={leads.onPress} /> : <Key large icon="next" label={W.next} disabled={!ready && !over} onPress={next} />}
          {leads ? <Key icon="next" label={W.next} onPress={next} /> : extra ? <Key icon={extra.icon} label={extra.label} onPress={extra.onPress} /> : <View style={styles.gap} />}
        </Keys>
      )}>
      <Caption>{step ? captionOf(step) : farewellLine}</Caption>
      {step && Asked ? (
        <Rise key={at}>
          <Asked step={step} tall={size.tall} board={board} tell={tell} hush={hush} onReady={onReady} onHear={onHear} onExtra={setExtra} number={at} first={first} moves={moves} plate={own} />
        </Rise>
      ) : null}
      {over && onNext ? <Quiet label={W.leave} onPress={onBack} /> : null}
    </Room>
  );
}

function Progress({ share }: { share: number }) {
  return (
    <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(share * 100) }} style={[recess, styles.track]}>
      <View style={[gold, styles.done, { width: `${Math.max(4, share * 100)}%` }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { width: 150, height: 8, borderRadius: 4, overflow: 'hidden' },
  done: { height: 8, borderRadius: 4 },
  gap: { width: 60 },
});
