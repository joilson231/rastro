import { test } from 'node:test';
import assert from 'node:assert/strict';
import { weekKey, weeklyTotals, goalProgress } from '../js/core/goals.js';
import { straightTrack, repeat } from './helpers.js';

const now = new Date(2026, 11, 3, 12).getTime();
const mk = (id, sport, start, meters) => ({ id, sport, start, points: straightTrack({ speeds: repeat(meters / 100, 100), start }), pauses: [], gaps: [] });

test('weekKey ISO', () => {
  assert.equal(weekKey(now), '2026-W49');
  assert.equal(weekKey(new Date(2026, 0, 1, 12).getTime()), '2026-W01');
  assert.equal(weekKey(new Date(2027, 0, 1, 12).getTime()), '2026-W53');
});
test('weeklyTotals retorna 12 semanas em ordem com a atual por último', () => {
  const w = weeklyTotals([mk('a', 'run', now - 3600e3, 5000)], 'run', 12, now);
  assert.equal(w.length, 12);
  assert.equal(w[11].week, '2026-W49');
  assert.equal(w[11].count, 1);
  assert.ok(Math.abs(w[11].distance - 5000) < 1);
  assert.equal(w[0].count, 0);
});
test('goalProgress mensal', () => {
  const acts = [mk('a', 'ride', new Date(2026, 11, 1, 8).getTime(), 10000), mk('b', 'ride', new Date(2026, 11, 2, 8).getTime(), 10000),
    mk('c', 'ride', new Date(2026, 10, 20, 8).getTime(), 10000), mk('d', 'run', now - 1e6, 10000)];
  const g = goalProgress(acts, { sport: 'ride', period: 'month', meters: 50000 }, now);
  assert.ok(Math.abs(g.ratio - 0.4) < 0.001);
  assert.equal(g.target, 50000);
});
