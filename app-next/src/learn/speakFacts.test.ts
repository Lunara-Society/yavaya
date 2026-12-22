import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ENGLISH } from './english.ts';
import { goodOf, nextOf, sayable, shareOf, soundsOf, understood, wordsOf } from './speakFacts.ts';

const missed = (phrase: string, heard: string) => wordsOf(phrase).filter((_, i) => !understood(phrase, heard)[i]);

test('said as it is written, everything is understood', () => {
  ENGLISH.flatMap((deck) => deck.cards).forEach(({ front }) => {
    assert.deepEqual(missed(front, front), [], front);
    assert.deepEqual(missed(front, front.toLowerCase().replaceAll('’', "'").replaceAll(/[?!.,]/g, '')), [], front);
  });
});
test('the phone may write it another way', () => {
  assert.deepEqual(missed('It costs ten dollars.', 'it costs $10'), []);
  assert.deepEqual(missed('I’ll be right back.', 'I will be write back'), []);
  assert.deepEqual(missed('Breakfast is from seven to ten.', 'breakfast is from 7 to 10'), []);
  assert.deepEqual(missed('A table for two?', 'a table 4 2'), []);
  assert.deepEqual(missed('I’m always on time.', 'I am always on time'), []);
  assert.deepEqual(missed('The Wi-Fi password is on the card.', 'the wifi password is on the card'), []);
  assert.deepEqual(missed('Is everything okay?', 'is everything OK'), []);
  assert.deepEqual(missed('Check-out is at noon.', 'checkout is at noon'), ['Check-out']);
});
test('what was not understood is pointed at', () => {
  assert.deepEqual(missed('Could you repeat that, please?', 'could you repeat cat please'), ['that,']);
  assert.deepEqual(missed('Do you have a reservation?', 'do you have a reservation'), []);
  assert.deepEqual(missed('Do you have a reservation?', 'do you have'), ['a', 'reservation?']);
  assert.deepEqual(missed('I’ll bring you clean towels.', 'I bring you clean towers'), ['I’ll', 'towels.']);
});
test('nothing said, nothing understood; and more words than the phrase do no harm', () => {
  assert.equal(shareOf(understood('Take your time.', '')), 0);
  assert.equal(shareOf(understood('Take your time.', 'okay um take your time my friend')), 1);
});
test('one word out of place does not cost the others', () => {
  assert.deepEqual(missed('What time do we start tomorrow?', 'tomorrow what time do we start'), ['tomorrow?']);
});
test('sounds', () => {
  assert.deepEqual(soundsOf('I can’t, won’t you?'), ['i', 'can', 'not', 'will', 'not', 'you']);
  assert.deepEqual(soundsOf('Here’s $5'), ['here', 'is', 'five', 'dollars']);
});
test('lists of things are not said', () => {
  const site = sayable(ENGLISH.find((deck) => deck.key === 'site')!.cards);
  assert.equal(site.length, 10);
  assert.ok(sayable(ENGLISH.find((deck) => deck.key === 'phone')!.cards).length === 10);
});
test('what is not well said yet comes round again', () => {
  const cards = ['a', 'b', 'c'].map((id) => ({ id, front: id, back: id }));
  assert.equal(nextOf(cards, {}, null)?.id, 'a');
  assert.equal(nextOf(cards, { a: 1 }, 'a')?.id, 'b');
  assert.equal(nextOf(cards, { a: 0.5, b: 1, c: 1 }, 'c')?.id, 'a');
  assert.equal(nextOf(cards, { a: 1, b: 0.4, c: 1 }, 'b')?.id, 'c');
  assert.equal(nextOf(cards, { a: 1, b: 1, c: 1 }, 'c')?.id, 'a');
  assert.equal(nextOf([], {}, null), null);
  assert.equal(goodOf(cards, { a: 1, b: 6 / 7, c: 4 / 5 }), 2);
});
