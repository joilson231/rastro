import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createAutoPause, AUTOPAUSE } from '../js/core/autopause.js';
import { straightTrack, repeat } from './helpers.js';

test('pausa só após 5 s parado e volta ao andar', () => {
  const ap = createAutoPause(AUTOPAUSE.run);
  const pts = straightTrack({ speeds: [...repeat(3, 10), ...repeat(0.1, 10), ...repeat(3, 3)] });
  const states = pts.map((p) => ap.update(p));
  assert.equal(states[10], 'moving');
  assert.equal(states[14], 'moving');
  assert.equal(states[16], 'paused');
  assert.equal(states[20], 'paused');
  assert.equal(states[22], 'moving');
});
test('valores de auto-pausa', () => {
  assert.deepEqual(AUTOPAUSE.run, { stopSpeed: 0.5, resumeSpeed: 1.0, holdMs: 5000 });
  assert.deepEqual(AUTOPAUSE.ride, { stopSpeed: 1.0, resumeSpeed: 2.0, holdMs: 5000 });
});
