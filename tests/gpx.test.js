import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toGPX } from '../js/core/gpx.js';

test('toGPX gera trkpt e ignora preenchidos', () => {
  const a = { id: 'x', sport: 'run', name: 'Corrida & teste', start: 0, points: [
    { t: 0, lat: 1, lon: 2, alt: 3, acc: 5 }, { t: 1000, lat: 1.1, lon: 2, alt: null, acc: 5, filled: true }, { t: 2000, lat: 1.2, lon: 2, alt: null, acc: 5 }] };
  const g = toGPX(a);
  assert.ok(g.startsWith('<?xml'));
  assert.ok(g.includes('<gpx'));
  assert.equal((g.match(/<trkpt /g) || []).length, 2);
  assert.ok(g.includes('<ele>3</ele>'));
  assert.ok(g.includes('Corrida &amp; teste'));
  assert.ok(g.includes('<time>1970-01-01T00:00:00.000Z</time>'));
  assert.ok(g.includes('<type>running</type>'));
});
