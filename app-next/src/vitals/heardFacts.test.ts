import assert from 'node:assert/strict';
import { test } from 'node:test';
import { answerIn, fromStart, isWhole, lowerOf, numbersIn, splitDigits, startOf, typable, typed, understood } from './heardFacts.ts';

test('numbers said with words, with digits, and with both', () => {
  assert.deepEqual(numbersIn('ciento veintiocho sobre ochenta y dos'), [[128], [82]]);
  assert.deepEqual(numbersIn('128 sobre 82'), [[128], [82]]);
  assert.deepEqual(numbersIn('128/82'), [[128], [82]]);
  assert.deepEqual(numbersIn('ciento cuarenta y cinco con noventa'), [[145], [90]]);
  assert.deepEqual(numbersIn('doscientos diez'), [[210]]);
  assert.deepEqual(numbersIn('ciento dos'), [[102]]);
  assert.deepEqual(numbersIn('cien sobre sesenta'), [[100], [60]]);
  assert.deepEqual(numbersIn('catorce nueve'), [[14, 9]]);
  assert.deepEqual(numbersIn('treinta y ocho y medio'), [[38.5]]);
  assert.deepEqual(numbersIn('treinta y siete punto dos'), [[37.2]]);
  assert.deepEqual(numbersIn('38 punto 5'), [[38.5]]);
  assert.deepEqual(numbersIn('38 grados y medio'), [[38.5]]);
  assert.deepEqual(numbersIn('38,5'), [[38.5]]);
  assert.deepEqual(numbersIn('ochenta noventa'), [[80, 90]]);
  assert.deepEqual(numbersIn('hola'), [[]]);
  assert.deepEqual(numbersIn(''), [[]]);
});

const pressure = (text: string) => { const { upper, lower, pulse } = understood(text, 'pressure'); return [upper, lower, pulse]; };
test('the pressure, in every way people say it', () => {
  assert.deepEqual(pressure('ciento veintiocho sobre ochenta y dos'), [128, 82, undefined]);
  assert.deepEqual(pressure('tengo la presión en 150 sobre 95'), [150, 95, undefined]);
  assert.deepEqual(pressure('la presión me salió ciento cuarenta noventa'), [140, 90, undefined]);
  assert.deepEqual(pressure('catorce nueve'), [140, 90, undefined]);
  assert.deepEqual(pressure('12 8'), [120, 80, undefined]);
  assert.deepEqual(pressure('12/8'), [120, 80, undefined]);
  assert.deepEqual(pressure('trece y medio sobre ocho'), [135, 80, undefined]);
  assert.deepEqual(pressure('14.9'), [140, 90, undefined]);
  assert.deepEqual(pressure('12882'), [128, 82, undefined]);
  assert.deepEqual(pressure('180110'), [180, 110, undefined]);
  assert.deepEqual(pressure('100 28 sobre 82'), [128, 82, undefined]);
  assert.deepEqual(pressure('100 28 82'), [128, 82, undefined]);
  assert.deepEqual(pressure('100 60'), [100, 60, undefined]);
  assert.deepEqual(pressure('128 sobre 82 pulso 75'), [128, 82, 75]);
  assert.deepEqual(pressure('128, 82, 75'), [128, 82, 75]);
  assert.deepEqual(pressure('82 sobre 128'), [128, 82, undefined]);
  assert.deepEqual(pressure('128-82'), [128, 82, undefined]);
  assert.deepEqual(pressure('ciento ochenta'), [180, undefined, undefined]);
  assert.deepEqual(pressure('la de mi mamá, con el aparato nuevo: 131 sobre 84'), [131, 84, undefined]);
});

test('sugar, and when it was measured', () => {
  assert.deepEqual(understood('ciento diez en ayunas', 'sugar'), { kind: 'sugar', upper: 110, when: 'before' });
  assert.deepEqual(understood('210 dos horas después de comer', 'sugar'), { kind: 'sugar', upper: 210, when: 'after' });
  assert.deepEqual(understood('dos horas después de comer, 210', 'sugar'), { kind: 'sugar', upper: 210, when: 'after' });
  assert.deepEqual(understood('antes de dormir tenía 95', 'sugar'), { kind: 'sugar', upper: 95, when: 'other' });
  assert.deepEqual(understood('antes de almorzar 95', 'sugar'), { kind: 'sugar', upper: 95, when: 'before' });
  assert.deepEqual(understood('azúcar 300', 'pressure'), { kind: 'sugar', upper: 300 });
});

test('a fever, with its tenths and its place, and in Fahrenheit', () => {
  assert.deepEqual(understood('treinta y ocho y medio en la axila', 'heat'), { kind: 'heat', upper: 38.5, place: 'armpit' });
  assert.deepEqual(understood('treinta y ocho cinco', 'heat'), { kind: 'heat', upper: 38.5 });
  assert.deepEqual(understood('37 8', 'heat'), { kind: 'heat', upper: 37.8 });
  assert.deepEqual(understood('39', 'heat'), { kind: 'heat', upper: 39 });
  assert.deepEqual(understood('98.6', 'heat'), { kind: 'heat', upper: 37 });
  assert.deepEqual(understood('ciento uno', 'heat'), { kind: 'heat', upper: 38.3 });
  assert.deepEqual(understood('38 con 5 en el oído', 'heat'), { kind: 'heat', upper: 38.5, place: 'ear' });
});

test('oxygen', () => {
  assert.deepEqual(understood('noventa y siete de oxígeno', 'pressure'), { kind: 'oxygen', upper: 97 });
  assert.deepEqual(understood('satura 88', 'heat'), { kind: 'oxygen', upper: 88 });
  assert.deepEqual(understood('noventa y siete por ciento', 'oxygen'), { kind: 'oxygen', upper: 97 });
});

test('a number that only makes sense as something else changes the dial; one that makes none is not believed', () => {
  assert.deepEqual(understood('38.5', 'pressure'), { kind: 'heat', upper: 38.5 });
  assert.deepEqual(understood('128 sobre 82', 'sugar'), { kind: 'pressure', upper: 128, lower: 82 });
  assert.equal(understood('hola buenas', 'pressure').upper, undefined);
  assert.equal(understood('presión 5000 sobre 3000', 'pressure').upper, undefined);
  assert.equal(understood('azúcar 5', 'sugar').upper, undefined);
});

test('nothing is told until nothing is missing', () => {
  assert.equal(isWhole(understood('ciento veintiocho', 'pressure')), false);
  assert.equal(isWhole(understood('128 82', 'pressure')), true);
  assert.equal(isWhole(understood('110', 'sugar')), true);
});

test('what they answer when they are asked back', () => {
  assert.deepEqual(answerIn('sí', 'pressure'), { yes: true });
  assert.deepEqual(answerIn('sí, está bien', 'pressure'), { yes: true });
  assert.deepEqual(answerIn('no', 'pressure'), { yes: false });
  assert.deepEqual(answerIn('no está bien', 'pressure'), { yes: false });
  assert.deepEqual(answerIn('no, ciento treinta sobre ochenta', 'pressure'), { heard: { kind: 'pressure', upper: 130, lower: 80 } });
  assert.deepEqual(answerIn('en ayunas', 'sugar'), { when: 'before' });
  assert.deepEqual(answerIn('en el oído', 'heat'), { place: 'ear' });
  assert.equal(answerIn('mirá la novela', 'pressure'), null);
  assert.equal(answerIn('', 'pressure'), null);
});

test('the lower number, when it was all that was missing', () => {
  assert.equal(lowerOf('noventa'), 90);
  assert.equal(lowerOf('nueve'), 90);
  assert.equal(lowerOf('cuarenta y cinco'), 45);
  assert.equal(lowerOf('ciento diez'), 110);
  assert.equal(lowerOf('no sé'), undefined);
});

test("the page's own keys need no point and no space", () => {
  assert.deepEqual(splitDigits('12882'), [128, 82]);
  assert.deepEqual(splitDigits('9560'), [95, 60]);
  assert.deepEqual(splitDigits('140110'), [140, 110]);
  assert.deepEqual(splitDigits('128'), [128]);
  assert.deepEqual(typed('12882', 'pressure'), { kind: 'pressure', upper: 128, lower: 82 });
  assert.deepEqual(typed('128', 'pressure'), { kind: 'pressure', upper: 128 });
  assert.deepEqual(typed('1288', 'pressure'), { kind: 'pressure', upper: 128, lower: 80 });
  assert.deepEqual(typed('385', 'heat'), { kind: 'heat', upper: 38.5 });
  assert.deepEqual(typed('38', 'heat'), { kind: 'heat', upper: 38 });
  assert.deepEqual(typed('1013', 'heat'), { kind: 'heat', upper: 38.5 });
  assert.deepEqual(typed('986', 'heat'), { kind: 'heat', upper: 37 });
  assert.deepEqual(typed('110', 'sugar'), { kind: 'sugar', upper: 110 });
  assert.equal(typable('1288299', 'pressure'), '12882');
  assert.equal(typable('1105', 'sugar'), '110');
});

test('what they already said comes in with them', () => {
  assert.equal(startOf('tengo la presión en 150 95'), 'presion:150/95');
  assert.equal(startOf('me salió la azúcar en 210'), 'azucar:210');
  assert.equal(startOf('quiero medir mi presión'), 'presion');
  assert.equal(startOf('vendo una moto'), undefined);
  assert.deepEqual(fromStart('presion:150/95'), { kind: 'pressure', upper: 150, lower: 95 });
  assert.deepEqual(fromStart('azucar'), { kind: 'sugar' });
  assert.deepEqual(fromStart('fiebre:38.5'), { kind: 'heat', upper: 38.5 });
  assert.equal(fromStart('nada'), null);
  assert.equal(fromStart(undefined), null);
});
