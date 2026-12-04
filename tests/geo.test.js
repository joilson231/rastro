import { test } from 'node:test';
import assert from 'node:assert/strict';
import { haversine, trackDistance, acceptPoint, elevationGain } from '../js/core/geo.js';

test('haversine de 1 grau de longitude no equador', () => {
  assert.ok(Math.abs(haversine({ lat: 0, lon: 0 }, { lat: 0, lon: 1 }) - 111195) <= 1);
});
test('trackDistance de lista vazia é 0', () => {
  assert.equal(trackDistance([]), 0);
});
test('trackDistance soma trechos', () => {
  const pts = [{ lat: 0, lon: 0 }, { lat: 0, lon: 0.001 }, { lat: 0, lon: 0.002 }];
  assert.ok(Math.abs(trackDistance(pts) - 222.39) < 0.5);
});
const p = (t, lon, acc = 5) => ({ t, lat: 0, lon, alt: null, acc });
test('acceptPoint rejeita precisão ruim', () => {
  assert.equal(acceptPoint(null, p(0, 0, 45), 'run'), false);
});
test('acceptPoint aceita primeiro ponto bom', () => {
  assert.equal(acceptPoint(null, p(0, 0), 'run'), true);
});
test('acceptPoint rejeita salto de 500 m em 2 s na corrida', () => {
  assert.equal(acceptPoint(p(0, 0), p(2000, 500 / 111195), 'run'), false);
});
test('acceptPoint aceita 8 m em 2 s', () => {
  assert.equal(acceptPoint(p(0, 0), p(2000, 8 / 111195), 'run'), true);
});
test('acceptPoint aceita 40 m em 2 s no pedal mas não na corrida', () => {
  assert.equal(acceptPoint(p(0, 0), p(2000, 40 / 111195), 'ride'), true);
  assert.equal(acceptPoint(p(0, 0), p(2000, 40 / 111195), 'run'), false);
});
test('elevationGain ignora altitudes nulas', () => {
  assert.equal(elevationGain([p(0, 0), p(1, 0)]), 0);
});
test('elevationGain soma subida contínua', () => {
  const pts = Array.from({ length: 21 }, (_, i) => ({ t: i, lat: 0, lon: 0, alt: 100 + i, acc: 5 }));
  const g = elevationGain(pts);
  assert.ok(g > 15 && g <= 20, `ganho ${g}`);
});
test('elevationGain ignora ruído pequeno', () => {
  const pts = Array.from({ length: 40 }, (_, i) => ({ t: i, lat: 0, lon: 0, alt: 100 + (i % 2) * 0.8, acc: 5 }));
  assert.equal(elevationGain(pts), 0);
});

import { simplifyTrack } from '../js/core/geo.js';
test('trackDistance ignora trecho marcado como novo início (seg)', () => {
  const pts = [{ lat: 0, lon: 0 }, { lat: 0, lon: 0.001 }, { lat: 0, lon: 0.01, seg: true }, { lat: 0, lon: 0.011 }];
  assert.ok(Math.abs(trackDistance(pts) - 222.39) < 0.5);
});
test('simplifyTrack reduz pontos e mantém extremos', () => {
  const pts = Array.from({ length: 2000 }, (_, i) => ({ t: i, lat: 0, lon: i * 1e-5, alt: null, acc: 5 }));
  const s = simplifyTrack(pts);
  assert.ok(s.length <= 400 && s.length > 50, `len ${s.length}`);
  assert.deepEqual(s[0], { lat: 0, lon: 0 });
  assert.equal(s.at(-1).lon, pts.at(-1).lon);
});
