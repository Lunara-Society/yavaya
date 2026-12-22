import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SCRIPTS } from '../engine/aidActs.ts';
import { BEAT_S, beatAt, LOOPS, PUSHES } from '../engine/rhythm.ts';
import { ACTS, GUIDES, type Step, type Who } from '../words/aid.ts';
import { after, aloud, digits, forWho, fresh, goTo, guideOf, lengthOf, noteLine, noting, paceOf, rateOf, start, stepAt, stepsOf, topicOf, TOPICS, whoIn, written, type Spot } from './aidFacts.ts';

const WHO: readonly Who[] = ['adult', 'child', 'baby'];
const spots = TOPICS.flatMap((topic) => WHO.flatMap((who) => stepsOf(topic, who).map((_, step): Spot => ({ topic, who, step }))));
const leads = (here: Spot): string[] => { const step = stepAt(here)!; return [...(step.answers?.map(({ to }) => to) ?? []), ...(step.next ? [step.next] : [])]; };

test('every answer leads to a step that is there, or says that it is the end', () => {
  spots.forEach((here) => leads(here).filter((to) => to !== 'end').forEach((to) => assert.ok(stepAt(goTo(here, to)), `${here.topic} ${here.step}: ${to}`)));
});

test('from the first step of every guide, the end can be reached from everywhere it leads', () => {
  const ways = (here: Spot): Spot[] => {
    const step = stepAt(here);
    if (!step) return [];
    // A chest is pushed until it breathes or help comes: both are asked on that page.
    if (step.beat) return [goTo(here, here.who === 'baby' ? 'respira/watch' : 'desmayo/side'), { ...here, step: stepsOf(here.topic, here.who).length }];
    return step.answers ? step.answers.map(({ to }) => goTo(here, to)) : [after(here)];
  };
  const key = ({ topic, who, step }: Spot) => `${topic} ${who} ${step}`;
  const reach = (from: Spot): Spot[] => {
    const seen = new Map<string, Spot>();
    const visit = (here: Spot): void => { if (seen.has(key(here))) return; seen.set(key(here), here); ways(here).forEach(visit); };
    visit(from);
    return [...seen.values()];
  };
  const ends = (from: Spot) => reach(from).some((here) => !stepAt(here));
  TOPICS.forEach((topic) => WHO.forEach((who) => reach(start(topic, who)).forEach((here) => assert.ok(ends(here), key(here)))));
});

test('no step is written and never shown', () => {
  const shown = new Set<string>();
  const visit = (here: Spot): void => {
    const step = stepAt(here);
    const key = `${here.topic} ${stepsOf(here.topic, here.who) === guideOf(here.topic).steps ? 'adult' : here.who} ${step?.id}`;
    if (!step || shown.has(key)) return;
    shown.add(key);
    leads(here).forEach((to) => visit(goTo(here, to)));
    if (!step.answers && !step.next) visit(after(here));
  };
  TOPICS.forEach((topic) => WHO.forEach((who) => visit(start(topic, who))));
  // What follows a chest that breathes again is reached from its own page.
  shown.add('respira baby watch');
  spots.forEach(({ topic, who, step }) => assert.ok(shown.has(`${topic} ${stepsOf(topic, who) === guideOf(topic).steps ? 'adult' : who} ${stepsOf(topic, who)[step]!.id}`), `${topic} ${who} ${step}`));
});

test('what has to be read from far is short, and every act is there and told to who cannot see it', () => {
  spots.forEach((here) => { const step: Step = stepAt(here)!; assert.ok(step.say.length <= 62, `${step.say} (${step.say.length})`); assert.ok(SCRIPTS[step.act] && ACTS[step.act]); });
  spots.forEach((here) => assert.ok((stepAt(here)!.more ?? '').length <= 175, `${here.topic} ${here.step}: ${stepAt(here)!.more?.length}`));
});

test('a baby is asked about where it is helped in another way', () => {
  assert.deepEqual(whoIn('respira').map(({ value }) => value), ['adult', 'child', 'baby']);
  assert.deepEqual(whoIn('ahoga'), [{ value: 'adult', label: 'Adulto o niño' }, { value: 'baby', label: 'Bebé' }]);
  assert.deepEqual(whoIn('quema'), []);
  assert.equal(stepAt(forWho({ topic: 'respira', who: 'adult', step: 3 }, 'baby'))?.act, 'babyPress');
  assert.deepEqual(goTo(start('parto'), 'respira:baby/push'), { topic: 'respira', who: 'baby', step: 3 });
  // Whoever chokes and falls is pushed on the chest as what they are.
  assert.equal(goTo(start('ahoga', 'baby'), 'respira/push').who, 'baby');
});

test('numbers are said as they are dialled', () => {
  assert.equal(digits('1-801-0029832'), '1 8 0 1 0 0 2 9 8 3 2');
  assert.equal(written('Llamá al {n}', '911'), 'Llamá al 911');
  assert.equal(aloud({ id: 'a', act: 'call', say: 'Que alguien llame al {n}, ya', more: '«¿Me oís?»' }, '911'), 'Que alguien llame al 9 1 1, ya. ¿Me oís?');
  assert.equal(aloud({ id: 'a', act: 'still', say: 'Nada de esto', no: ['Cortar', 'Chupar'] }, '911'), 'Nada de esto. No hagás esto: Cortar. Chupar.');
});

test('it understands how people tell what happened', () => {
  const said: Record<string, string> = {
    'mi papá no respira': 'respira', 'se está ahogando con un pedazo de carne': 'ahoga', 'un niño se ahogó en el río': 'agua', 'se cortó con el machete y sangra mucho': 'sangra',
    'le duele el pecho y suda frío': 'pecho', 'tiene la boca torcida': 'derrame', 'está convulsionando': 'convulsion', 'mi mamá se desmayó': 'desmayo', 'ya viene el bebé': 'parto', 'mi hermana rompió fuente': 'parto',
    'se le hinchó la cara': 'alergia', 'se me bajó el azúcar': 'azucar', 'chocó en la moto': 'golpe', 'me quemé con aceite': 'quema', 'le dio corriente': 'corriente', 'mi hijo tomó cloro': 'veneno',
    'lo picó una culebra': 'culebra', 'me picó un alacrán': 'alacran', 'me mordió un perro': 'perro', 'tengo fiebre y me duelen los huesos': 'dengue', 'el niño tiene diarrea': 'suero', 'le dio insolación': 'calor',
  };
  Object.entries(said).forEach(([text, topic]) => assert.equal(topicOf(text), topic, text));
  assert.equal(topicOf('vendo mi bicicleta'), null);
  assert.equal(topicOf('busco trabajo de cocinera'), null);
});

test('what is written down keeps its hour, once, and only of today', () => {
  const now = new Date(2026, 11, 22, 15, 42).getTime();
  const old = { what: 'Mordida de culebra', at: now - 13 * 3_600_000 };
  const notes = noting([old, { what: 'Convulsión', at: now - 600_000, lasted: 200 }], { what: 'El golpe', at: now });
  assert.deepEqual(notes.map(({ what }) => what), ['Convulsión', 'El golpe']);
  assert.equal(noting(notes, { what: 'El golpe', at: now + 1000 }).length, 2);
  assert.deepEqual(fresh([old], now), []);
  assert.equal(noteLine(notes[0]!), 'Convulsión: duró 3 minutos y 20 segundos');
  assert.match(noteLine(notes[1]!), /^El golpe: 3:42/);
  assert.equal(lengthOf(60), '1 minuto');
  assert.equal(lengthOf(45), '45 segundos');
});

test('the beat: 110 a minute, 30 and 2, and never ten seconds without pushing', () => {
  assert.ok(Math.abs(LOOPS.push / BEAT_S - 110) < 1e-9);
  const counted = Array.from({ length: PUSHES }, (_, i) => beatAt(i * BEAT_S, true));
  counted.forEach((beat, i) => assert.deepEqual([beat.kind, 'count' in beat && beat.count, 'phase' in beat && Math.abs(beat.phase - 0.5) < 1e-6], ['push', i + 1, true]));
  const rest = LOOPS.both - PUSHES * BEAT_S;
  assert.ok(rest < 10);
  const pushed = PUSHES * BEAT_S;
  assert.deepEqual([1.5, 3.9].map((s) => { const beat = beatAt(pushed + s, true); return beat.kind === 'breathe' && beat.air > 0.5 ? beat.count : 0; }), [1, 2]);
  assert.equal(beatAt(LOOPS.both - 0.1, true).kind, 'ready');
  assert.equal(beatAt(LOOPS.both, true).kind, 'push');
  assert.equal(beatAt(59.999, false).kind, 'push');
});

test('who practises is told to go faster or slower', () => {
  const taps = (rate: number) => Array.from({ length: 8 }, (_, i) => (i * 60_000) / rate);
  assert.equal(rateOf([0, 500]), null);
  assert.equal(rateOf(taps(110)), 110);
  assert.deepEqual([80, 100, 112, 120, 140].map((rate) => paceOf(rateOf(taps(rate))!)), ['slow', 'good', 'good', 'good', 'fast']);
});

test('the list keeps to what the guides say', () => {
  assert.equal(TOPICS.length, 21);
  assert.deepEqual(TOPICS.filter((topic) => GUIDES[topic].group === 'now'), ['respira', 'ahoga', 'sangra']);
});
