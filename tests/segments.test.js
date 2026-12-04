import { test } from 'node:test';
import assert from 'node:assert/strict';
import { matchSegment, segmentLeaderboard, distanceToRoute, ghostPosition, ghostDelta, makeSegment } from '../js/core/segments.js';
import { straightTrack, repeat, M_PER_DEG } from './helpers.js';

const lon = (m) => m / M_PER_DEG;
const seg = makeSegment({ id: 's', name: 'Reta', sport: 'run', points: [{ lat: 0, lon: lon(1000) }, { lat: 0, lon: lon(1500) }] });

test('makeSegment calcula distância', () => {
  assert.ok(Math.abs(seg.distance - 500) < 1);
});
test('matchSegment em trajeto reto a 5 m/s', () => {
  const e = matchSegment(straightTrack({ speeds: repeat(5, 400) }), seg); // 2 km
  assert.ok(e);
  assert.ok(Math.abs(e.time - 100) <= 2, `tempo ${e.time}`);
});
test('matchSegment null se não chega ao fim', () => {
  assert.equal(matchSegment(straightTrack({ speeds: repeat(5, 260) }), seg), null); // 1,3 km
});
test('matchSegment null se trajeto passa longe', () => {
  const pts = straightTrack({ speeds: repeat(5, 400), lat: 0.001 }); // ~111 m ao norte
  assert.equal(matchSegment(pts, seg), null);
});
test('segmentLeaderboard ordena por tempo', () => {
  const a = { id: 'a', sport: 'run', start: 1, points: straightTrack({ speeds: repeat(5, 400) }) };
  const b = { id: 'b', sport: 'run', start: 2, points: straightTrack({ speeds: repeat(4, 500) }) };
  const c = { id: 'c', sport: 'ride', start: 3, points: straightTrack({ speeds: repeat(10, 200) }) };
  const lb = segmentLeaderboard([b, a, c], seg);
  assert.deepEqual(lb.map((x) => x.activityId), ['a', 'b']);
});
test('distanceToRoute de ponto 10 m ao lado', () => {
  const route = { points: [{ lat: 0, lon: 0 }, { lat: 0, lon: lon(500) }] };
  const d = distanceToRoute({ lat: 10 / M_PER_DEG, lon: lon(200) }, route);
  assert.ok(Math.abs(d - 10) < 1, `d ${d}`);
});
test('distanceToRoute após o fim mede até a ponta', () => {
  const route = { points: [{ lat: 0, lon: 0 }, { lat: 0, lon: lon(500) }] };
  assert.ok(Math.abs(distanceToRoute({ lat: 0, lon: lon(530) }, route) - 30) < 1);
});
test('ghostPosition e ghostDelta', () => {
  const ref = straightTrack({ speeds: repeat(4, 300), start: 1000 }); // 1200 m em 300 s
  const g = ghostPosition(ref, 100000);
  assert.ok(Math.abs(g.lon - lon(400)) < 1e-6);
  assert.ok(Math.abs(ghostDelta({ distance: 400, elapsedMs: 110000 }, ref) - 10) < 0.5); // 10 s atrás
  assert.ok(Math.abs(ghostDelta({ distance: 400, elapsedMs: 90000 }, ref) + 10) < 0.5);
  assert.equal(ghostDelta({ distance: 5000, elapsedMs: 1 }, ref), null);
  assert.equal(ghostPosition(ref, 999999).lon, ref[ref.length - 1].lon);
});
