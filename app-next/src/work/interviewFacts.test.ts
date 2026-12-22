import assert from 'node:assert/strict';
import { test } from 'node:test';
import { paceOf } from '../hub/breaths.ts';
import { COUNTRIES } from '../salud/emergencyNumbers.ts';
import { INTERVIEW, OF_THE_JOB, QUESTIONS, RIGHTS } from '../words/interview.ts';
import { interviewOf, lookAt, mostOf } from './interviewFacts.ts';

const q = (id: string) => QUESTIONS[id]!;
const marked = (answer: string, id: string, tone: 'good' | 'care', pace: number | null = null) => lookAt(answer, q(id), pace).said.filter((word) => word.tone === tone).map(({ text }) => text).join(' ');

test('every example is a good answer to its own question', () => {
  Object.values(QUESTIONS).forEach((question) => {
    const look = lookAt(question.example, question, 150);
    assert.deepEqual(look.better.filter((key) => key !== 'story'), [], question.id);
    assert.ok(look.good.length > 0 || !question.story, question.id);
  });
});
test('what helps is seen, as a phone writes it', () => {
  const look = lookAt('pues una vez en la tienda de mi tia yo atendi a 60 personas en un dia y al final me felicitaron todos ahi', q('best'), null);
  assert.deepEqual(look.good, ['story', 'number']);
  assert.deepEqual(look.better, []);
  assert.equal(marked('trabajé dos años', 'you', 'good'), 'trabajé dos años');
});
test('what gets in the way is pointed at, with the kindest first', () => {
  assert.deepEqual(lookAt('mi jefe era muy grosero y me trataban mal', q('left'), null).better, ['blame']);
  assert.equal(marked('la verdad no tengo experiencia', 'noexp', 'care'), 'no tengo experiencia');
  assert.deepEqual(lookAt('No, gracias.', q('ask'), null).better, ['no']);
  assert.deepEqual(lookAt('no', q('ask'), null).better, ['no']);
  assert.deepEqual(lookAt('No sé si ya lo dijo, ¿cómo es un día normal aquí?', q('ask'), null).better, []);
});
test('fillers are counted, and the same words with a meaning are not', () => {
  const look = lookAt('este yo trabajé o sea en una tienda o sea vendiendo ropa y pues también zapatos en este trabajo la verdad aprendí mucho', q('you'), null);
  assert.deepEqual(look.filler, { word: 'o sea', times: 2 });
  assert.equal(marked('este yo trabajé o sea en una tienda o sea vendiendo ropa y pues también zapatos en este trabajo la verdad aprendí mucho', 'you', 'care'), 'este o sea o sea pues');
  assert.equal(lookAt('en este trabajo pues la verdad me gusta', q('you'), null).filler, null);
});
test('short, long and fast', () => {
  assert.ok(lookAt('soy puntual', q('you'), null).better.includes('short'));
  assert.ok(!lookAt('de lunes a viernes por la mañana', q('when'), null).better.includes('short'));
  assert.ok(lookAt('palabra '.repeat(171), q('you'), null).better.includes('long'));
  assert.ok(lookAt('palabra '.repeat(60), q('you'), 210).better.includes('fast'));
  assert.ok(!lookAt('palabra '.repeat(60), q('you'), 180).better.includes('fast'));
});
test('pace adds up the breaths, and says nothing of too little', () => {
  assert.equal(paceOf([{ words: 20, ms: 8000 }, { words: 30, ms: 12_000 }]), 150);
  assert.equal(paceOf([{ words: 5, ms: 1500 }]), null);
  assert.equal(paceOf([{ words: 30, ms: 0 }]), null);
  assert.equal(paceOf([]), null);
});
test('an interview begins with who they are, ends with their questions, and brings what was practised least', () => {
  const ids = (kind: keyof typeof OF_THE_JOB, practised = {}) => interviewOf(kind, practised).map(({ id }) => id);
  assert.deepEqual(ids('shop'), ['you', 'why', 'angry', 'looking', 'problem', 'ask']);
  assert.deepEqual(ids('shop', { why: 1, problem: 1 }), ['you', 'best', 'angry', 'looking', 'weak', 'ask']);
  assert.ok(!ids('first', { problem: 1, weak: 1, when: 1, pay: 1 }).includes('left'));
  INTERVIEW.jobs.forEach(({ value }) => assert.equal(new Set(ids(value)).size, 6));
});
test('one thing to take home', () => {
  const look = (better: string[]) => ({ said: [], good: [], better, filler: null }) as unknown as Parameters<typeof mostOf>[0][number];
  assert.equal(mostOf([look(['short']), look(['story', 'short']), look([])]), 'short');
  assert.equal(mostOf([look([])]), null);
});
test('the laws are of countries the app knows, each with where it is written', () => {
  const codes = COUNTRIES.map(({ code }) => code);
  Object.entries(RIGHTS).forEach(([code, rights]) => {
    assert.ok(codes.includes(code), code);
    rights.forEach(({ say, law }) => { assert.ok(say.length > 0); assert.match(law, /artículo \d+|Human Rights Watch/); });
  });
});
