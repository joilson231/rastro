import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createAutoPause, AUTOPAUSE } from '../js/core/autopause.js';
import { straightTrack, repeat, M_PER_DEG } from './helpers.js';

test('pausa só após 5 s parado e volta ao se afastar 10 m', () => {
  const ap = createAutoPause(AUTOPAUSE.run);
  const pts = straightTrack({ speeds: [...repeat(3, 10), ...repeat(0.1, 10), ...repeat(3, 5)] });
  const states = pts.map((p) => ap.update(p));
  assert.equal(states[10], 'moving');
  assert.equal(states[14], 'moving');
  assert.equal(states[16], 'paused');
  assert.equal(states[20], 'paused');
  assert.equal(states[22], 'paused'); // só 6 m
  assert.equal(states[24], 'moving'); // 12 m
});
test('ruído de GPS parado não tira da pausa', () => {
  const ap = createAutoPause(AUTOPAUSE.run);
  const pts = [];
  for (let i = 0; i < 10; i++) pts.push({ t: i * 1000, lat: 0, lon: 0, alt: null, acc: 5 }); // parado: entra em pausa
  for (let i = 10; i < 60; i++) pts.push({ t: i * 1000, lat: 0, lon: (i % 2 ? 3 : -3) / M_PER_DEG, alt: null, acc: 5 }); // ruído de ±3 m
  const states = pts.map((p) => ap.update(p));
  assert.ok(states.slice(10).every((s) => s === 'paused'));
});
test('valores de auto-pausa', () => {
  assert.deepEqual(AUTOPAUSE.run, { stopSpeed: 0.5, resumeDistance: 10, holdMs: 5000 });
  assert.deepEqual(AUTOPAUSE.ride, { stopSpeed: 1.0, resumeDistance: 15, holdMs: 5000 });
});
