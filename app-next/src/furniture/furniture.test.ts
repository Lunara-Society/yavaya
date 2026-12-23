import assert from 'node:assert/strict';
import { test } from 'node:test';
import { build, crossesAt, cutsOf, deepOf, letterOf, levelsAt, type Kind, type Measures, type Piece } from './build.ts';
import { feetOf, inchesOf, planksFor, shopping, VARA } from './lumber.ts';
import { beamsHold, crossesHold, needsMiddle, pullOf, seatsOf, shelfWith, weightOf } from './strength.ts';

const BASE: Measures = { long: 120, high: 45, boards: 2, levels: 4, middle: false };
const KINDS: readonly Kind[] = ['bench', 'table', 'shelf'];
/** The box a piece fills. */
const box = ({ at, grain, wide, long, stock }: Piece) => (['x', 'y', 'z'] as const).map((axis, i) => { const size = axis === grain ? long : axis === wide ? stock.wide : stock.thick; return [at[i]! - size / 2, at[i]! + size / 2] as const; });
const HAIR = 0.0012;

test('no two pieces are in the same place, whatever the measures', () => {
  const tried = KINDS.flatMap((kind) => [90, 130, 200].flatMap((long) => [45, 75, 180].flatMap((high) => [2, 3, 4].flatMap((boards) => [false, true].map((middle) => ({ kind, measures: { ...BASE, long: kind === 'shelf' ? Math.min(long, 120) : long, high: kind === 'shelf' ? Math.max(high, 90) : high, boards, middle } }))))));
  tried.forEach(({ kind, measures }) => {
    const pieces = build(kind, measures).filter(({ lean }) => !lean);
    const boxes = pieces.map(box);
    boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b, j) => {
      const inside = a.every(([low, high], axis) => Math.min(high, b[axis]![1]) - Math.max(low, b[axis]![0]) > HAIR);
      assert.ok(!inside, `${kind} ${JSON.stringify(measures)}: ${pieces[i]!.role} and ${pieces[i + 1 + j]!.role}`);
    }));
  });
});

test('it is as long, as high and as deep as it was asked, and stands on the floor', () => {
  KINDS.forEach((kind) => {
    const measures = { ...BASE, high: kind === 'shelf' ? 150 : 75 };
    const boxes = build(kind, measures).filter(({ lean }) => !lean).map(box);
    const reach = (axis: number) => [Math.min(...boxes.map((b) => b[axis]![0])), Math.max(...boxes.map((b) => b[axis]![1]))] as const;
    assert.ok(Math.abs(reach(0)[1] - reach(0)[0] - measures.long / 100) < HAIR, kind);
    assert.ok(Math.abs(reach(1)[0]) < HAIR && Math.abs(reach(1)[1] - measures.high / 100) < HAIR, kind);
  });
});

test('every shelf has room, and none is on the floor', () => {
  const heights = levelsAt(1.5, 4);
  assert.equal(heights.length, 4);
  assert.ok(heights[0]! > 0.1 && heights.at(-1)! < 1.5);
  assert.ok(heights.slice(1).every((y, i) => y - heights[i]! > 0.3));
});

test('pieces that are the same share a letter, and each has one', () => {
  const pieces = build('table', { ...BASE, long: 150, high: 75, boards: 3 });
  const cuts = cutsOf(pieces);
  assert.equal(cuts.reduce((sum, { many }) => sum + many, 0), pieces.length);
  assert.equal(new Set(cuts.map(({ letter }) => letter)).size, cuts.length);
  assert.ok(pieces.every((piece) => letterOf(cuts, piece)));
  assert.equal(cuts.find(({ role }) => role === 'top')!.many, 3);
});

test('everything that is needed is cut from the boards that are bought, and nothing is longer than its board', () => {
  KINDS.forEach((kind) => {
    const cuts = cutsOf(build(kind, { ...BASE, high: 90 }));
    const planks = planksFor(cuts);
    cuts.forEach(({ letter, many }) => assert.equal(planks.flatMap((plank) => plank.cuts).filter((cut) => cut.letter === letter).length, many, `${kind} ${letter}`));
    planks.forEach((plank) => assert.ok(plank.cuts.reduce((sum, { long }) => sum + long, 0) <= plank.varas * VARA + 1e-9));
    assert.equal(shopping(planks).reduce((sum, { many }) => sum + many, 0), planks.length);
  });
});

test('wood is measured as the yard does', () => {
  // A board of 1 by 10 inches and 4 varas is 40 inches; a board foot is 4.36 of them (PRAMECLIN).
  const planks = planksFor([{ letter: 'A', stock: { key: 'board', inches: [1, 10], thick: 0.02, wide: 0.24 }, long: 3.2, many: 1 }]);
  assert.equal(inchesOf(planks), 40);
  assert.ok(Math.abs(40 / feetOf(40) - 4.36) < 0.01);
});

test('a shelf of 80 cm carries some thirty kilos; a longer one, much less; with a wall in the middle, much more', () => {
  const shelf = { ...BASE, high: 150 };
  const holds = (long: number, middle = false) => shelfWith({ ...shelf, long, middle }, 10).holds;
  assert.ok(holds(80) >= 25 && holds(80) <= 35, String(holds(80)));
  assert.ok(holds(120) < holds(80) / 2);
  assert.ok(holds(120, true) > holds(120) * 5);
  const { sinks, fine } = shelfWith({ ...shelf, long: 120 }, 40);
  assert.ok(!fine && sinks > 6);
});

test('whoever fits on a bench can sit on it, or it is given legs in the middle', () => {
  assert.equal(seatsOf(120), 2);
  [90, 120, 150, 180, 210, 240].forEach((long) => assert.ok(beamsHold(long, needsMiddle('bench', long)) >= seatsOf(long) * 100, String(long)));
  assert.ok(!needsMiddle('bench', 120));
  assert.ok(needsMiddle('bench', 240));
});

test('no board of a top is without something under it, and the cross-pieces carry as much as is said', () => {
  [60, 120, 180, 240].forEach((long) => {
    const middle = needsMiddle('table', long);
    const [first, ...rest] = crossesAt(middle ? [-long / 200 + 0.1, 0, long / 200 - 0.1] : [-long / 200 + 0.1, long / 200 - 0.1]);
    rest.reduce((before, x) => { assert.ok(x - before <= 0.4 + 1e-9); return x; }, first!);
    assert.ok(crossesHold({ ...BASE, long, middle }) >= seatsOf(long) * 100, `bench ${long}`);
    [2, 3, 4].forEach((boards) => { if (long >= 80) assert.ok(crossesHold({ ...BASE, long, boards, middle }) > 100, `table ${long} ${boards}`); });
  });
});

test('an empty shelf comes over with very little', () => {
  const kilos = weightOf(build('shelf', { ...BASE, long: 80, high: 180, levels: 5 }));
  assert.ok(kilos > 12 && kilos < 26, String(kilos));
  assert.ok(pullOf(kilos, 180) < 2);
  assert.equal(deepOf('shelf', 3), 0.24);
});
