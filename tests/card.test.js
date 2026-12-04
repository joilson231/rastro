import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fitRoute, hitSticker } from '../js/core/card.js';

test('fitRoute encaixa trajeto na caixa mantendo proporção e centralizando', () => {
  const pts = [{ lat: 0, lon: 0 }, { lat: 0, lon: 0.01 }]; // linha leste-oeste
  const box = { x: 100, y: 200, w: 800, h: 600 };
  const xy = fitRoute(pts, box, 50);
  assert.equal(xy.length, 2);
  assert.ok(Math.abs(xy[0].x - 150) < 0.5 && Math.abs(xy[1].x - 850) < 0.5);
  assert.ok(Math.abs(xy[0].y - 500) < 0.5 && Math.abs(xy[1].y - 500) < 0.5); // centro vertical
});
test('fitRoute com norte para cima', () => {
  const xy = fitRoute([{ lat: 0, lon: 0 }, { lat: 0.01, lon: 0 }], { x: 0, y: 0, w: 100, h: 100 }, 0);
  assert.ok(xy[1].y < xy[0].y);
});
test('fitRoute com um ponto ou vazio', () => {
  assert.deepEqual(fitRoute([], { x: 0, y: 0, w: 10, h: 10 }), []);
  assert.deepEqual(fitRoute([{ lat: 1, lon: 1 }], { x: 0, y: 0, w: 10, h: 10 }, 0), [{ x: 5, y: 5 }]);
});
test('hitSticker escolhe a figurinha de cima', () => {
  const st = [{ x: 100, y: 100, w: 80, h: 80 }, { x: 120, y: 120, w: 80, h: 80 }];
  assert.equal(hitSticker(st, 125, 125), 1);
  assert.equal(hitSticker(st, 65, 65), 0);
  assert.equal(hitSticker(st, 500, 500), -1);
});
