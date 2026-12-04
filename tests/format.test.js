import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatDuration, formatPace, formatKm, formatSpeed } from '../js/core/format.js';

test('formatPace', () => {
  assert.equal(formatPace(330), '5:30');
  assert.equal(formatPace(Infinity), '--:--');
  assert.equal(formatPace(0), '--:--');
  assert.equal(formatPace(NaN), '--:--');
});
test('formatDuration', () => {
  assert.equal(formatDuration(3725), '1:02:05');
  assert.equal(formatDuration(65), '1:05');
  assert.equal(formatDuration(0), '0:00');
});
test('formatKm usa vírgula', () => {
  assert.equal(formatKm(5234), '5,23');
  assert.equal(formatKm(0), '0,00');
});
test('formatSpeed em km/h', () => {
  assert.equal(formatSpeed(24.5 / 3.6), '24,5');
  assert.equal(formatSpeed(NaN), '0,0');
});
