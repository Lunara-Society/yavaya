import assert from 'node:assert/strict';
import test from 'node:test';
import { clockAt, leanOf, midnightAt, moonDay, moonHeight, moonlit, moonOn, phasesAfter, seasonOf, shapeOf, sunDay, tideOn, whenSeen } from './moonFacts.ts';

// Phases of 2026, 2027 and 2029 as published by the United States Naval Observatory (aa.usno.navy.mil, read 22 Dec 2026), in universal time.
const NAVY = [
  '2026-01-03T10:03 full', '2026-01-10T15:48 last', '2026-01-18T19:52 new', '2026-01-26T04:47 first',
  '2026-02-01T22:09 full', '2026-02-09T12:43 last', '2026-02-17T12:01 new', '2026-02-24T12:27 first',
  '2026-03-03T11:38 full', '2026-03-11T09:38 last', '2026-03-19T01:23 new', '2026-03-25T19:18 first',
  '2026-04-02T02:12 full', '2026-04-10T04:51 last', '2026-04-17T11:52 new', '2026-04-24T02:32 first',
  '2026-05-01T17:23 full', '2026-05-09T21:10 last', '2026-05-16T20:01 new', '2026-05-23T11:11 first',
  '2026-05-31T08:45 full', '2026-06-08T10:00 last', '2026-06-15T02:54 new', '2026-06-21T21:55 first',
  '2026-06-29T23:56 full', '2026-07-07T19:29 last', '2026-07-14T09:43 new', '2026-07-21T11:05 first',
  '2026-07-29T14:36 full', '2026-08-06T02:21 last', '2026-08-12T17:37 new', '2026-08-20T02:46 first',
  '2026-08-28T04:18 full', '2026-09-04T07:51 last', '2026-09-11T03:27 new', '2026-09-18T20:44 first',
  '2026-09-26T16:49 full', '2026-10-03T13:25 last', '2026-10-10T15:50 new', '2026-10-18T16:12 first',
  '2026-10-26T04:12 full', '2026-11-01T20:28 last', '2026-11-09T07:02 new', '2026-11-17T11:48 first',
  '2026-11-24T14:53 full', '2026-12-01T06:08 last', '2026-12-09T00:52 new', '2026-12-17T05:42 first',
  '2026-12-24T01:28 full', '2026-12-30T18:59 last', '2027-01-07T20:24 new', '2027-01-15T20:34 first',
  '2027-01-22T12:17 full', '2027-01-29T10:55 last', '2027-02-06T15:56 new', '2027-02-14T07:58 first',
  '2027-02-20T23:23 full', '2027-02-28T05:16 last', '2027-03-08T09:29 new', '2027-03-15T16:25 first',
  '2027-03-22T10:44 full', '2027-03-30T00:54 last', '2027-04-06T23:51 new', '2027-04-13T22:56 first',
  '2027-04-20T22:27 full', '2027-04-28T20:18 last', '2027-05-06T10:58 new', '2027-05-13T04:44 first',
  '2027-05-20T10:59 full', '2027-05-28T13:58 last', '2027-06-04T19:40 new', '2027-06-11T10:56 first',
  '2027-06-19T00:44 full', '2027-06-27T04:54 last', '2027-07-04T03:02 new', '2027-07-10T18:39 first',
  '2027-07-18T15:45 full', '2027-07-26T16:55 last', '2027-08-02T10:05 new', '2027-08-09T04:54 first',
  '2027-08-17T07:29 full', '2027-08-25T02:27 last', '2027-08-31T17:41 new', '2027-09-07T18:31 first',
  '2027-09-15T23:03 full', '2027-09-23T10:20 last', '2027-09-30T02:36 new', '2027-10-07T11:47 first',
  '2027-10-15T13:47 full', '2027-10-22T17:29 last', '2027-10-29T13:36 new', '2027-11-06T08:00 first',
  '2027-11-14T03:26 full', '2027-11-21T00:48 last', '2027-11-28T03:24 new', '2027-12-06T05:22 first',
  '2027-12-13T16:09 full', '2027-12-20T09:11 last', '2027-12-27T20:12 new', '2029-01-07T13:26 last',
  '2029-01-14T17:24 new', '2029-01-22T19:23 first', '2029-01-30T06:03 full', '2029-02-05T21:52 last',
  '2029-02-13T10:31 new', '2029-02-21T15:10 first', '2029-02-28T17:10 full', '2029-03-07T07:51 last',
  '2029-03-15T04:19 new', '2029-03-23T07:33 first', '2029-03-30T02:26 full', '2029-04-05T19:51 last',
  '2029-04-13T21:40 new', '2029-04-21T19:50 first', '2029-04-28T10:37 full', '2029-05-05T09:48 last',
  '2029-05-13T13:42 new', '2029-05-21T04:16 first', '2029-05-27T18:37 full', '2029-06-04T01:19 last',
  '2029-06-12T03:50 new', '2029-06-19T09:54 first', '2029-06-26T03:22 full', '2029-07-03T17:57 last',
  '2029-07-11T15:51 new', '2029-07-18T14:14 first', '2029-07-25T13:36 full', '2029-08-02T11:15 last',
  '2029-08-10T01:56 new', '2029-08-16T18:55 first', '2029-08-24T01:51 full', '2029-09-01T04:33 last',
  '2029-09-08T10:44 new', '2029-09-15T01:29 first', '2029-09-22T16:29 full', '2029-09-30T20:57 last',
  '2029-10-07T19:14 new', '2029-10-14T11:09 first', '2029-10-22T09:27 full', '2029-10-30T11:32 last',
  '2029-11-06T04:24 new', '2029-11-13T00:35 first', '2029-11-21T04:03 full', '2029-11-28T23:48 last',
  '2029-12-05T14:52 new', '2029-12-12T17:49 first', '2029-12-20T22:46 full', '2029-12-28T09:49 last',
];
const MINUTE = 60_000;
const minutesApart = (a: Date | null, b: string) => (a ? Math.abs(a.getTime() - Date.parse(b)) / MINUTE : Infinity);
const MANAGUA = { latitude: 12.1364, longitude: -86.2514, hours: -6 };
/** The night of a day there. */
const night = (day: string) => new Date(`${day}T00:00:00-06:00`);
const TEGUCIGALPA = { latitude: 14.0818, longitude: -87.2068, hours: -6 };

test('every phase of three years falls within three minutes of the Naval Observatory’s', () => {
  NAVY.forEach((line) => {
    const [at, name] = line.split(' ') as [string, string];
    const found = phasesAfter(new Date(Date.parse(`${at}:00Z`) - 86_400_000), 1)[0]!;
    assert.equal(found.name, name, line);
    assert.ok(minutesApart(found.at, `${at}:00Z`) < 3, `${line} came out at ${found.at.toISOString()}`);
  });
});

test('the sun and the moon come up and go down when the Naval Observatory says, in two towns', () => {
  const midnight = new Date('2026-12-27T00:00:00-06:00');
  const [sun, moon] = [sunDay(midnight, MANAGUA), moonDay(midnight, MANAGUA)];
  assert.ok(minutesApart(sun.rise, '2026-12-27T06:04:00-06:00') < 2);
  assert.ok(minutesApart(sun.set, '2026-12-27T17:29:00-06:00') < 2);
  assert.ok(minutesApart(moon.rise, '2026-12-27T21:30:00-06:00') < 4);
  assert.ok(minutesApart(moon.set, '2026-12-27T09:23:00-06:00') < 4);
  const north = [sunDay(midnight, TEGUCIGALPA), moonDay(midnight, TEGUCIGALPA)] as const;
  assert.ok(minutesApart(north[0].rise, '2026-12-27T06:11:00-06:00') < 2);
  assert.ok(minutesApart(north[1].rise, '2026-12-27T21:32:00-06:00') < 4);
});

test('how much of it is lit agrees with what the Naval Observatory gives, and with the phase', () => {
  assert.ok(Math.abs(moonOn(new Date('2026-12-27T12:00:00-06:00')).lit - 0.81) < 0.02);
  assert.ok(moonOn(new Date('2026-12-24T01:28:00Z')).lit > 0.99);
  assert.ok(moonOn(new Date('2026-12-09T00:52:00Z')).lit < 0.01);
  const quarter = moonOn(new Date('2026-12-17T05:42:00Z'));
  assert.ok(Math.abs(quarter.lit - 0.5) < 0.02 && Math.abs(quarter.part - 0.25) < 0.005);
});

test('in the tropics the young moon lies on its back: its lit side looks down at the sun that has just set', () => {
  // Three days after new, at dusk in Managua: the moon’s right side, the lit one, has turned to point down.
  const lean = leanOf(new Date('2026-12-12T18:20:00-06:00'), MANAGUA);
  assert.ok(lean < -55 && lean > -115, `leans ${lean}`);
  // Seen from far to the north it stands up instead.
  const lisbon = leanOf(new Date('2026-12-12T18:00:00Z'), { latitude: 60, longitude: 0, hours: 0 });
  assert.ok(Math.abs(lisbon) < 50, `leans ${lisbon}`);
});

test('it is shown at an hour when it is really up, if it is up at all that night', () => {
  const full = whenSeen(night('2026-12-24'), MANAGUA);
  assert.ok(moonHeight(full, MANAGUA) > 10);
  assert.ok(clockAt(full, MANAGUA).getHours() >= 19);
});

test('it is called what people call it', () => {
  assert.deepEqual([0.01, 0.2, 0.5, 0.75, 0.97].map(seasonOf), ['tender', 'growing', 'ripe', 'waning', 'tender']);
  assert.deepEqual([0, 0.12, 0.25, 0.4, 0.5, 0.6, 0.75, 0.9, 0.995].map(shapeOf), ['new', 'crescent', 'first', 'almost', 'full', 'less', 'last', 'thin', 'new']);
});

test('a full moon lights the whole night, one past its last quarter only the end of it, and a new one none', () => {
  const full = moonlit(night('2026-12-23'), MANAGUA)!;
  assert.ok(minutesApart(full.from, '2026-12-23T17:26:00-06:00') < 3 && minutesApart(full.to, '2026-12-24T06:02:00-06:00') < 3);
  const late = moonlit(night('2026-12-31'), MANAGUA)!;
  assert.ok(late.from > new Date('2027-01-01T00:00:00-06:00') && late.from < new Date('2027-01-01T03:00:00-06:00'), String(late.from));
  // A young moon is there at nightfall and goes down with the evening.
  const young = moonlit(night('2026-12-13'), MANAGUA)!;
  assert.ok(young.to > new Date('2026-12-13T19:30:00-06:00') && young.to < new Date('2026-12-13T23:00:00-06:00'), String(young.to));
  assert.equal(moonlit(night('2026-12-08'), MANAGUA), null);
});

test('the sea is largest a day or two after new and full moon, and smallest after the quarters', () => {
  assert.deepEqual([0.02, 0.05, 0.54, 0.29, 0.8, 0.15, 0.4, 0.99].map(tideOn), ['large', 'large', 'large', 'small', 'small', null, null, null]);
});

test('days and hours are those of the town, wherever the phone is', () => {
  const late = new Date('2026-12-22T04:30:00Z');
  assert.equal(midnightAt(late, MANAGUA).toISOString(), '2026-12-21T06:00:00.000Z');
  const wall = clockAt(late, MANAGUA);
  assert.deepEqual([wall.getDate(), wall.getHours(), wall.getMinutes()], [21, 22, 30]);
});
