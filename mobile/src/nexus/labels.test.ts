/* eslint-disable ts-patterns/no-magic-numbers -- test fixtures: label boxes in points */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importance, measure, placeLabels, type LabelBox } from './labels.ts';

test('a long name wraps to two lines at the box width; a short one stays on one', () => {
  assert.deepEqual(measure('Salud y Bienestar', 12, 14, 80), { w: 80, h: 28 });
  const short = measure('Hogar', 12, 14, 80);
  assert.equal(short.h, 14);
  assert.ok(short.w < 80);
});

test('the focused name always shows; one that would touch it steps back', () => {
  const boxes: LabelBox[] = [
    { cx: 100, top: 300, w: 80, h: 14 },
    { cx: 130, top: 305, w: 80, h: 14 },
    { cx: 300, top: 300, w: 80, h: 14 },
  ];
  const shown = placeLabels(boxes, importance(1, [0.9, 0.1, 0.5]), [false, false, false]);
  assert.deepEqual(shown, [false, true, true]);
});

test('without a focus, the name nearest the camera wins a collision', () => {
  const boxes: LabelBox[] = [{ cx: 100, top: 300, w: 80, h: 14 }, { cx: 120, top: 302, w: 80, h: 14 }];
  assert.deepEqual(placeLabels(boxes, importance(-1, [-0.2, 0.8]), [false, false]), [false, true]);
});

test('names apart by more than their widths and the gap both show; hidden names never show', () => {
  const boxes: LabelBox[] = [{ cx: 50, top: 100, w: 60, h: 14 }, { cx: 140, top: 100, w: 60, h: 14 }, { cx: 400, top: 100, w: 60, h: 14 }];
  assert.deepEqual(placeLabels(boxes, [0, 1, 2], [false, false, true]), [true, true, false]);
});

test('importance puts the focus first, then nearest first', () => {
  assert.deepEqual(importance(2, [0.1, 0.9, -0.5, 0.4]), [2, 1, 3, 0]);
});
