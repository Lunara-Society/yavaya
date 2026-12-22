import assert from 'node:assert/strict';
import { test } from 'node:test';
import { heardOf, soundOf, wasHeard } from './sound.ts';

test('a word is understood however the phone writes it', () => {
  ([['seis', '6'], ['diez', '10'], ['vaca', 'baca'], ['hoy', 'oi'.replace('i', 'y')], ['zapato', 'sapato'], ['llave', 'yabe'], ['queso', 'Queso.'], ['guía', 'guia'], ['gente', 'jente'], ['mamá', 'mama'], ['mil', '1.000']] as const)
    .forEach(([written, heard]) => assert.ok(wasHeard(written, heard), `${written} / ${heard}: ${soundOf(written)} / ${soundOf(heard)}`));
});
test('another word is another word', () => {
  ([['dado', 'dedo'], ['pan', 'van'], ['niña', 'nina'], ['pero', 'perro'], ['chile', 'kile']] as const).forEach(([written, heard]) => assert.ok(!wasHeard(written, heard), written));
  assert.ok(!wasHeard('dado', ''));
});
test('one said among others counts, and a line is told word by word', () => {
  assert.ok(wasHeard('casa', 'la casa'));
  assert.deepEqual(heardOf('Salimos a las seis.', 'salimos las 6'), [true, false, true, true]);
});
