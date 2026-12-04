import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bestEffort, computeRecords, RECORD_DEFS } from '../js/core/records.js';
import { straightTrack, repeat } from './helpers.js';

const v = (pace) => 1000 / pace;
const mk = (id, sport, points) => ({ id, sport, start: points[0].t, points, pauses: [], gaps: [], name: id });

test('bestEffort retorna null se o treino é curto', () => {
  assert.equal(bestEffort(straightTrack({ speeds: repeat(v(300), 900) }), 5000), null); // 3 km
});
test('bestEffort acha o km mais rápido no meio', () => {
  const pts = straightTrack({ speeds: [...repeat(v(360), 360), ...repeat(v(240), 240), ...repeat(v(360), 1440)] });
  const e = bestEffort(pts, 1000);
  assert.ok(Math.abs(e.time - 240) < 2, `tempo ${e.time}`);
});
test('computeRecords de corrida', () => {
  const a = mk('a', 'run', straightTrack({ speeds: repeat(v(300), 1800) })); // 6 km
  const b = mk('b', 'run', straightTrack({ speeds: repeat(v(280), 600) }));
  const c = mk('c', 'ride', straightTrack({ speeds: repeat(10, 2000) }));
  const r = computeRecords([a, b, c], 'run');
  assert.equal(r.efforts['1k'].activityId, 'b');
  assert.equal(r.efforts['5k'].activityId, 'a');
  assert.equal(r.efforts['10k'], undefined);
  assert.equal(r.longest.activityId, 'a');
  assert.equal(r.bestAvgSpeed, undefined);
});
test('computeRecords de pedal tem maior velocidade média', () => {
  const c = mk('c', 'ride', straightTrack({ speeds: repeat(10, 2000) }));
  const r = computeRecords([c], 'ride');
  assert.equal(r.efforts['10k'].activityId, 'c');
  assert.equal(r.bestAvgSpeed.activityId, 'c');
});
test('RECORD_DEFS', () => {
  assert.deepEqual(RECORD_DEFS.run.map((d) => d.m), [1000, 5000, 10000, 21097]);
  assert.deepEqual(RECORD_DEFS.ride.map((d) => d.m), [10000, 40000]);
});
test('computeRecords sem treinos', () => {
  const r = computeRecords([], 'run');
  assert.deepEqual(r.efforts, {});
  assert.equal(r.longest, null);
});

import { activityAchievements } from '../js/core/records.js';
test('activityAchievements marca recorde e posição', () => {
  const a = mk('a', 'run', straightTrack({ speeds: repeat(v(300), 1800) }));            // 6 km a 5:00
  const b = mk('b', 'run', straightTrack({ speeds: repeat(v(280), 400), start: 1e7 }));  // 1,4 km a 4:40
  const ach = activityAchievements(b, [a, b]);
  assert.deepEqual(ach.find((x) => x.key === '1k'), { key: '1k', label: '1 km', rank: 1, time: ach.find((x) => x.key === '1k').time });
  assert.equal(ach.find((x) => x.key === '5k'), undefined);
  const achA = activityAchievements(a, [a, b]);
  assert.equal(achA.find((x) => x.key === '1k').rank, 2);
  assert.equal(achA.find((x) => x.key === '5k').rank, 1);
  assert.equal(achA.find((x) => x.key === 'longest').rank, 1);
});

import { computeEfforts } from '../js/core/records.js';
test('computeEfforts e uso de esforços salvos sem pontos', () => {
  const pts = straightTrack({ speeds: repeat(v(300), 1800) });
  const ef = computeEfforts(pts, 'run');
  assert.ok(Math.abs(ef['5k'] - 1500) < 2);
  assert.equal(ef['10k'], undefined);
  const meta = { id: 'm', sport: 'run', start: 0, summary: { distance: 6000, moving: 1800, avgSpeed: 3.33, elevGain: 0, elapsed: 1800 }, efforts: ef };
  const r = computeRecords([meta], 'run');
  assert.equal(r.efforts['5k'].activityId, 'm');
});
