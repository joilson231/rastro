import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findGaps, fillGaps } from '../js/core/gaps.js';
import { trackDistance } from '../js/core/geo.js';

function withGap() {
  const pts = [];
  let t = 0, lon = 0;
  for (let i = 0; i < 10; i++) { pts.push({ t, lat: 0, lon, alt: 10, acc: 5 }); t += 2000; lon += 0.0001; }
  t += 240000 - 2000; lon += 0.01;
  for (let i = 0; i < 10; i++) { pts.push({ t, lat: 0, lon, alt: 20, acc: 5 }); t += 2000; lon += 0.0001; }
  return pts;
}

test('findGaps acha buraco de 240 s', () => {
  const g = findGaps(withGap());
  assert.equal(g.length, 1);
  assert.equal(g[0].to - g[0].from, 240000);
});
test('findGaps sem buracos', () => {
  assert.deepEqual(findGaps([{ t: 0 }, { t: 2000 }]), []);
  assert.deepEqual(findGaps([]), []);
});
test('fillGaps insere 47 pontos em linha reta', () => {
  const pts = withGap();
  const filled = fillGaps(pts);
  assert.equal(filled.length - pts.length, 47);
  assert.equal(filled.filter((p) => p.filled).length, 47);
  assert.ok(Math.abs(trackDistance(filled) - trackDistance(pts)) < 1);
  const mid = filled.find((p) => p.filled);
  assert.ok(mid.alt > 10 && mid.alt < 20);
});
