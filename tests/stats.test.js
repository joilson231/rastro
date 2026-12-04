import { test } from 'node:test';
import assert from 'node:assert/strict';
import { summarize, splits, paceZones, seriesForChart } from '../js/core/stats.js';
import { straightTrack, repeat } from './helpers.js';

const v5 = 1000 / 300; // 5:00/km

test('summarize sem pontos não gera NaN', () => {
  const s = summarize({ sport: 'run', points: [], pauses: [] });
  assert.equal(s.distance, 0);
  assert.equal(s.avgPace, Infinity);
  for (const k of ['distance', 'elapsed', 'moving', 'avgSpeed', 'maxSpeed', 'elevGain']) assert.ok(Number.isFinite(s[k]), k);
});
test('summarize com um ponto não gera NaN', () => {
  const s = summarize({ sport: 'run', points: [{ t: 0, lat: 0, lon: 0, alt: null, acc: 5 }], pauses: [] });
  assert.equal(s.elapsed, 0);
  assert.equal(s.avgSpeed, 0);
});
test('summarize em ritmo de 5:00/km', () => {
  const pts = straightTrack({ speeds: repeat(v5, 750) });
  const s = summarize({ sport: 'run', points: pts, pauses: [] });
  assert.ok(Math.abs(s.distance - 2500) < 1);
  assert.ok(Math.abs(s.avgPace - 300) < 0.5);
});
test('pausa de 60 s reduz o tempo em movimento', () => {
  const pts = straightTrack({ speeds: repeat(v5, 750) });
  const s = summarize({ sport: 'run', points: pts, pauses: [{ from: 100000, to: 160000 }] });
  assert.equal(s.elapsed, 750);
  assert.equal(s.moving, 690);
});
test('splits de 2,5 km', () => {
  const sp = splits(straightTrack({ speeds: repeat(v5, 750) }));
  assert.equal(sp.length, 3);
  assert.ok(Math.abs(sp[0].distance - 1000) < 1 && Math.abs(sp[2].distance - 500) < 1);
  for (const s of sp) assert.ok(Math.abs(s.pace - 300) < 1, `pace ${s.pace}`);
});
test('splits ignora sobra menor que 100 m', () => {
  const sp = splits(straightTrack({ speeds: repeat(v5, 315) })); // 1050 m
  assert.equal(sp.length, 1);
});
test('paceZones corrida coloca 5:30/km na Z3', () => {
  const z = paceZones(straightTrack({ speeds: repeat(1000 / 330, 100) }), 'run');
  assert.equal(z.length, 5);
  assert.equal(z[2].seconds, 100);
});
test('paceZones pedal coloca 25 km/h na Z3', () => {
  const z = paceZones(straightTrack({ speeds: repeat(25 / 3.6, 60) }), 'ride');
  assert.equal(z[2].seconds, 60);
});
test('seriesForChart tem mesmo tamanho', () => {
  const s = seriesForChart(straightTrack({ speeds: repeat(3, 20) }));
  assert.equal(s.dist.length, 21);
  assert.equal(s.speed.length, 21);
  assert.ok(Math.abs(s.speed[10] - 3) < 0.01);
});
