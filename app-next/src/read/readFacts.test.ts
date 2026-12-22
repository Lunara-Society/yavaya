import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { findsIn, foreignOf, hoursFor, isBlurry, pieceAt, piecesOf, saidAs, wordAt, type Page, type Piece } from './readFacts.ts';

const paper = (name: string): Page => ({ uri: '', ...JSON.parse(readFileSync(new URL(`../../tools/reading/${name}.json`, import.meta.url), 'utf8')) });
const said = (...texts: string[]): Piece[] => texts.map((text) => saidAs({ text: '', places: [], lines: [] }, text));
const now = new Date(2026, 11, 22, 10);

test('a paper is said by paragraphs, with the words cut at the end of a line made whole', () => {
  const pieces = piecesOf(paper('receta'));
  assert.equal(pieces.length, 6);
  assert.equal(pieces[2]!.text, 'Amoxicilina 500 mg Tomar 1 cápsula cada 8 horas por 7 días, después de comer. Terminar el tratamiento aunque se sienta mejor.');
  assert.equal(pieces[2]!.lines.length, 4);
});
test('every word knows its letters and where it stands', () => {
  const pieces = piecesOf(paper('receta'));
  pieces.forEach((piece) => piece.places.forEach((place) => assert.ok(place.at?.length === 8 && piece.text.slice(place.from, place.to).trim().length > 0)));
  const [, , dose] = pieces;
  assert.equal(dose!.text.slice(dose!.places[wordAt(dose!, dose!.text.indexOf('tratamiento'))]!.from).slice(0, 5), 'trata');
  assert.equal(wordAt(dose!, 0), 0);
  assert.equal(wordAt(dose!, 9999), dose!.places.length - 1);
});
test('a long paragraph is said in more than one breath, never in the middle of a sentence', () => {
  const sentence = 'Esta es una frase de prueba que dice lo mismo una y otra vez para llenar el papel.';
  const words = `${sentence} ${sentence} ${sentence} ${sentence}`.split(' ').map((text) => ({ text, at: [0, 0, 1, 0, 1, 1, 0, 1] }));
  const pieces = piecesOf({ uri: '', width: 1, height: 1, language: 'es', blocks: [{ lines: [{ text: '', at: [0, 0, 1, 0, 1, 1, 0, 1], sure: 1, words }] }] });
  assert.equal(pieces.length, 2);
  assert.ok(pieces.every((piece) => piece.text.endsWith('.')));
});
test('a hyphen that belongs to the word stays', () => {
  const word = (text: string) => ({ text, at: [0, 0, 1, 0, 1, 1, 0, 1] });
  const line = (...words: string[]) => ({ text: words.join(' '), at: [0, 0, 1, 0, 1, 1, 0, 1], sure: 1, words: words.map(word) });
  const page = (...lines: ReturnType<typeof line>[]): Page => ({ uri: '', width: 1, height: 1, language: 'es', blocks: [{ lines }] });
  assert.equal(piecesOf(page(line('ruta', 'Managua-'), line('Granada')))[0]!.text, 'ruta Managua- Granada');
  assert.equal(piecesOf(page(line('auto-', 'lavado')))[0]!.text, 'auto- lavado');
});
test('put into Spanish, a piece keeps its place on the paper and its words can still be followed', () => {
  const piece = piecesOf(paper('carta'))[2]!;
  const other = saidAs(piece, 'Su cita es el 15 de enero a las 9:00 a. m.');
  assert.equal(other.lines, piece.lines);
  assert.equal(other.places.length, 12);
  assert.equal(other.text.slice(other.places[1]!.from, other.places[1]!.to), 'cita');
});
test('a paper in another language is told apart, and a few words are not enough', () => {
  assert.equal(foreignOf(paper('carta')), 'en');
  assert.equal(foreignOf(paper('receta')), null);
  const short = { ...paper('carta'), blocks: [{ lines: [paper('carta').blocks[0]!.lines[1]!] }] };
  assert.equal(foreignOf(short), null);
  assert.equal(foreignOf({ ...paper('receta'), language: 'fil' }), null);
});
test('a line that is touched is found, also a little beside it', () => {
  const page = paper('receta');
  const pieces = piecesOf(page);
  const [x = 0, y = 0] = page.blocks[3]!.lines[1]!.at;
  assert.equal(pieceAt(pieces, x + 200, y + 10), 3);
  assert.equal(pieceAt(pieces, 5, y + 10), 3);
});
test('a photo that moved is noticed', () => {
  const page = paper('receta');
  assert.equal(isBlurry(page), false);
  assert.equal(isBlurry({ ...page, blocks: page.blocks.map((block, i) => ({ lines: block.lines.map((line) => ({ ...line, sure: i < 3 ? 0.3 : 0.9 })) })) }), true);
});

test('the sample prescription: two medicines, an appointment and a phone', () => {
  const finds = findsIn(piecesOf(paper('receta')), now);
  assert.deepEqual(finds, [
    { kind: 'visit', at: new Date(2027, 0, 15, 8, 30), hasHour: true },
    { kind: 'medicine', name: 'Amoxicilina 500 mg', dose: '1 cápsula', times: ['06:00', '14:00', '22:00'] },
    { kind: 'medicine', name: 'Losartán 50 mg', dose: '1 tableta', times: ['08:00'] },
    { kind: 'phone', shown: '2222-0000', dial: '22220000' },
  ]);
});
test('the sample letter in English: its appointment', () => {
  assert.deepEqual(findsIn(piecesOf(paper('carta')), now, 'en'), [{ kind: 'visit', at: new Date(2027, 0, 15, 9), hasHour: true }]);
});
test('how often, as papers say it', () => {
  assert.deepEqual(hoursFor('Tomar 1 cada 12 horas'), ['08:00', '20:00']);
  assert.deepEqual(hoursFor('1 tab c/8h x 5 días'), ['06:00', '14:00', '22:00']);
  assert.deepEqual(hoursFor('una cápsula cada seis horas'), ['06:00', '12:00', '18:00', '00:00']);
  assert.deepEqual(hoursFor('3 veces al día'), ['08:00', '14:00', '20:00']);
  assert.deepEqual(hoursFor('una vez al día, antes de dormir'), ['21:00']);
  assert.deepEqual(hoursFor('Tomar en ayunas'), ['06:30']);
  assert.deepEqual(hoursFor('Guardar en lugar fresco'), []);
  assert.deepEqual(hoursFor('cada tantas horas'), []);
});
test('what is not a medicine is not taken for one', () => {
  assert.deepEqual(findsIn(said('Tomar 500 mg cada 8 horas'), now), []);
  assert.deepEqual(findsIn(said('Arroz 500 g. Precio por libra'), now), []);
  assert.deepEqual(findsIn(said('Mantener fuera del alcance de los niños'), now), []);
});
test('phones, and numbers that are not phones', () => {
  const phones = (text: string) => findsIn(said(text), now).map((find) => (find.kind === 'phone' ? find.dial : find.kind));
  assert.deepEqual(phones('Llame al +505 8888 7777 o al 2222-0000'), ['+50588887777', '22220000']);
  assert.deepEqual(phones('Call (305) 555-0100 today'), ['+13055550100']);
  assert.deepEqual(phones('Año escolar 2026-2027'), []);
  assert.deepEqual(phones('Cédula 001-010180-0001A'), []);
  assert.deepEqual(phones('Factura 00012345678901'), []);
  assert.deepEqual(phones('Fecha 15/01/2027'), []);
});
test('an appointment needs a word that says so, and to be ahead', () => {
  const visit = (text: string, language = 'es') => findsIn(said(text), now, language).map((find) => (find.kind === 'visit' ? find.at.toString() : find.kind));
  assert.deepEqual(visit('Control: 03/02/2027 a las 2:15 pm'), [new Date(2027, 1, 3, 14, 15).toString()]);
  assert.deepEqual(visit('Interview 02/03/2027 14:30', 'en'), [new Date(2027, 1, 3, 14, 30).toString()]);
  assert.deepEqual(visit('Managua, 15 de enero de 2027'), []);
  assert.deepEqual(visit('Su cita fue el 15 de enero de 2026'), []);
  assert.deepEqual(visit('Cita el 24 de diciembre'), [new Date(2026, 11, 24, 8).toString()]);
  assert.deepEqual(visit('Cita: 5 de setiembre a las 12:00 p. m.'), [new Date(2027, 8, 5, 12).toString()]);
});
