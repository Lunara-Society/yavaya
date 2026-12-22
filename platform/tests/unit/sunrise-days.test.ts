import { describe, expect, it } from 'vitest';
import { SUNRISE_RULES } from '@/config/business-rules';
import { addDays, hourOf, isTimeZone, nextDue, stateOf, sunDay, type Sun } from '@/server/domains/sunrise/day';

/** "Buenos días": which morning a moment belongs to, how a window looks, and when somebody would be told (docs/SUNRISE.md). */

const MANAGUA = 'America/Managua';
const at = (text: string) => new Date(text);
const sun = (over: Partial<Sun> = {}): Sun => ({ byMinute: 9 * 60, timeZone: MANAGUA, lastAt: at('2026-12-22T06:52:00-06:00'), spokeAt: null, restUntil: null, ...over });

describe('the morning a moment belongs to', () => {
  it('is still last night until three', () => {
    expect(sunDay(at('2026-12-23T02:59:00-06:00'), MANAGUA)).toBe('2026-12-22');
    expect(sunDay(at('2026-12-23T03:00:00-06:00'), MANAGUA)).toBe('2026-12-23');
  });

  it('is the owner’s own, wherever the server or the family is', () => {
    const early = at('2026-12-23T05:30:00Z');
    expect(sunDay(early, MANAGUA)).toBe('2026-12-22');
    expect(sunDay(early, 'Europe/Madrid')).toBe('2026-12-23');
  });

  it('counts days across a month and a year', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2027-03-01', -1)).toBe('2027-02-28');
  });
});

describe('how a window looks', () => {
  const state = (now: string, over: Partial<Sun> = {}, missed = 0) => stateOf({ ...sun(over), missed }, at(now));

  it('is up all day once the sun was raised, and dark again the next morning', () => {
    expect(state('2026-12-22T07:00:00-06:00')).toBe('up');
    expect(state('2026-12-23T02:00:00-06:00')).toBe('up');
    expect(state('2026-12-23T05:00:00-06:00')).toBe('waiting');
  });

  it('is late from the hour they set, not a minute before', () => {
    expect(state('2026-12-23T08:59:00-06:00')).toBe('waiting');
    expect(state('2026-12-23T09:00:00-06:00')).toBe('late');
  });

  it('stays late the morning after a day without sun, even before the hour', () => {
    expect(state('2026-12-24T06:00:00-06:00', {}, 1)).toBe('late');
  });

  it('rests, and wakes on the day it said', () => {
    const over = { restUntil: '2026-12-26' };
    expect(state('2026-12-25T12:00:00-06:00', over)).toBe('resting');
    expect(state('2026-12-26T08:00:00-06:00', over)).toBe('waiting');
  });

  it('is at peace for the day once somebody spoke with them', () => {
    const over = { spokeAt: at('2026-12-23T10:00:00-06:00') };
    expect(state('2026-12-23T18:00:00-06:00', over)).toBe('spoke');
    expect(state('2026-12-24T09:30:00-06:00', over)).toBe('late');
  });
});

describe('when their people would be told', () => {
  const due = (now: string, over: Partial<Sun> = {}) => nextDue(sun(over), at(now)).toISOString();
  const nine = (day: string) => at(`${day}T09:00:00-06:00`).toISOString();

  it('is the next morning after a sun', () => {
    expect(due('2026-12-22T06:52:00-06:00')).toBe(nine('2026-12-23'));
  });

  it('is today when yesterday had a sun and the hour is still ahead', () => {
    expect(due('2026-12-23T08:00:00-06:00')).toBe(nine('2026-12-23'));
  });

  it('is never about an hour already gone: setting it at noon tells nobody today', () => {
    expect(due('2026-12-23T12:00:00-06:00')).toBe(nine('2026-12-24'));
  });

  it('waits for the end of a rest, and starts again from a conversation', () => {
    expect(due('2026-12-22T12:00:00-06:00', { restUntil: '2026-12-30' })).toBe(nine('2026-12-30'));
    expect(due('2026-12-23T10:00:00-06:00', { spokeAt: at('2026-12-23T10:00:00-06:00') })).toBe(nine('2026-12-24'));
  });

  it('keeps the same hour on the clock when the clocks change', () => {
    const mami = { timeZone: 'America/New_York', lastAt: at('2027-03-13T08:00:00-05:00') };
    // On 14 March 2027 New York moves to summer time: nine in the morning is an hour earlier in UTC.
    expect(due('2027-03-13T08:00:00-05:00', mami)).toBe('2027-03-14T13:00:00.000Z');
    expect(due('2027-03-12T08:00:00-05:00', { ...mami, lastAt: at('2027-03-12T08:00:00-05:00') })).toBe('2027-03-13T14:00:00.000Z');
  });
});

describe('small print', () => {
  it('says an hour the way it is read', () => {
    expect(hourOf(9 * 60)).toBe('9:00');
    expect(hourOf(7 * 60 + 15)).toBe('7:15');
  });

  it('knows a real zone from a made-up one', () => {
    expect(isTimeZone(MANAGUA)).toBe(true);
    expect(isTimeZone('Yavaya/Sol')).toBe(false);
  });

  it('offers only hours that fall on its own step, all of them after the day has begun', () => {
    expect(SUNRISE_RULES.byMinute % SUNRISE_RULES.stepMinutes).toBe(0);
    expect(SUNRISE_RULES.earliestMinute).toBeGreaterThan(SUNRISE_RULES.dayStartsMinute);
  });
});
