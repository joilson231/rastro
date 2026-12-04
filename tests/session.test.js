import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSession, finalizeActivity, defaultName } from '../js/core/session.js';
import { straightTrack, repeat } from './helpers.js';
import { trackDistance } from '../js/core/geo.js';

const T0 = new Date(2026, 11, 3, 7, 0).getTime();

test('defaultName por período do dia', () => {
  assert.equal(defaultName('run', new Date(2026, 11, 3, 7).getTime()), 'Corrida da manhã');
  assert.equal(defaultName('ride', new Date(2026, 11, 3, 15).getTime()), 'Pedal da tarde');
  assert.equal(defaultName('run', new Date(2026, 11, 3, 21).getTime()), 'Corrida da noite');
  assert.equal(defaultName('ride', new Date(2026, 11, 3, 3).getTime()), 'Pedal da madrugada');
});

test('sessão acumula distância e avisa cada km', () => {
  const s = createSession({ sport: 'run', start: T0, id: 'x' });
  const kms = [];
  for (const p of straightTrack({ speeds: repeat(3, 700), start: T0 })) {
    const r = s.addPosition(p);
    if (r.kmCrossed) kms.push(r.kmCrossed);
  }
  assert.deepEqual(kms, [1, 2]);
  assert.ok(Math.abs(s.distance - 2100) < 2);
});

test('sessão descarta ponto ruim', () => {
  const s = createSession({ sport: 'run', start: T0, id: 'x' });
  s.addPosition({ t: T0, lat: 0, lon: 0, alt: null, acc: 5 });
  assert.equal(s.addPosition({ t: T0 + 1000, lat: 0, lon: 0.00001, alt: null, acc: 80 }).accepted, false);
  assert.equal(s.draft.points.length, 1);
});

test('pausa manual ignora pontos e desconta tempo', () => {
  const s = createSession({ sport: 'run', start: T0, id: 'x' });
  const pts = straightTrack({ speeds: repeat(3, 100), start: T0 });
  pts.slice(0, 50).forEach((p) => s.addPosition(p));
  s.pause(T0 + 50000);
  assert.equal(s.addPosition(pts[60]).accepted, false);
  s.resume(T0 + 80000);
  assert.equal(s.movingSeconds(T0 + 100000), 70);
  assert.equal(s.status, 'recording');
});

test('auto-pausa abre e fecha pausa', () => {
  const s = createSession({ sport: 'run', start: T0, id: 'x' });
  const pts = straightTrack({ speeds: [...repeat(3, 10), ...repeat(0, 30), ...repeat(3, 10)], start: T0 });
  let sawPaused = false;
  for (const p of pts) if (s.addPosition(p).autopaused) sawPaused = true;
  assert.ok(sawPaused);
  assert.equal(s.draft.pauses.length, 1);
  assert.ok(s.draft.pauses[0].to != null);
  const paused = (s.draft.pauses[0].to - s.draft.pauses[0].from) / 1000;
  assert.ok(paused >= 20 && paused <= 30, `pausa ${paused}`);
});

test('sessão retomada a partir de rascunho', () => {
  const s = createSession({ sport: 'run', start: T0, id: 'x' });
  straightTrack({ speeds: repeat(3, 100), start: T0 }).forEach((p) => s.addPosition(p));
  const s2 = createSession({ draft: JSON.parse(JSON.stringify(s.draft)) });
  assert.ok(Math.abs(s2.distance - s.distance) < 0.01);
  assert.equal(s2.draft.id, 'x');
});

test('finalizeActivity fecha pausa aberta, acha e preenche buraco fora de pausas', () => {
  const pts = straightTrack({ speeds: repeat(3, 20), start: T0 });
  const later = straightTrack({ speeds: repeat(3, 20), start: T0 + 300000, lon0: pts.at(-1).lon + 0.005 });
  const draft = { id: 'x', sport: 'run', start: T0, points: [...pts, ...later], pauses: [{ from: T0 + 320000, to: null }], gaps: [], name: '' };
  const a = finalizeActivity(draft);
  assert.equal(a.gaps.length, 1);
  assert.ok(a.points.some((p) => p.filled));
  assert.ok(a.pauses[0].to != null);
  assert.equal(a.name, 'Corrida da manhã');
});

test('finalizeActivity não trata pausa como buraco', () => {
  const pts = straightTrack({ speeds: repeat(3, 20), start: T0 });
  const later = straightTrack({ speeds: repeat(3, 20), start: T0 + 300000, lon0: pts.at(-1).lon });
  const draft = { id: 'x', sport: 'run', start: T0, points: [...pts, ...later], pauses: [{ from: T0 + 21000, to: T0 + 299000 }], gaps: [], name: 'Meu treino' };
  const a = finalizeActivity(draft);
  assert.equal(a.gaps.length, 0);
  assert.ok(!a.points.some((p) => p.filled));
  assert.equal(a.name, 'Meu treino');
});

test('andar durante pausa manual não soma distância', () => {
  const s = createSession({ sport: 'run', start: T0, id: 'x' });
  straightTrack({ speeds: repeat(3, 20), start: T0 }).forEach((p) => s.addPosition(p));
  const before = s.distance;
  const stopLon = s.lastPoint.lon;
  s.pause(T0 + 21000);
  s.resume(T0 + 300000);
  // 400 m adiante depois da pausa
  const after = straightTrack({ speeds: repeat(3, 10), start: T0 + 300000, lon0: stopLon + 400 / 111194.93 });
  after.forEach((p) => s.addPosition(p));
  assert.ok(Math.abs(s.distance - before - 30) < 1, `somou ${s.distance - before}`);
  assert.equal(s.draft.points.find((p) => p.t === T0 + 300000).seg, true);
  const a = finalizeActivity(s.draft);
  assert.ok(Math.abs(trackDistance(a.points) - s.distance) < 1);
});

test('retomar rascunho salvo há horas não conta o tempo fechado', () => {
  const s = createSession({ sport: 'run', start: T0, id: 'x' });
  straightTrack({ speeds: repeat(3, 100), start: T0 }).forEach((p) => s.addPosition(p));
  const draft = JSON.parse(JSON.stringify(s.draft));
  draft.savedAt = T0 + 100000;
  const now = T0 + 3 * 3600e3;
  const s2 = createSession({ draft, now });
  assert.equal(Math.round(s2.movingSeconds(now)), 100);
  const next = straightTrack({ speeds: repeat(3, 5), start: now, lon0: 0.05 });
  next.forEach((p) => s2.addPosition(p));
  assert.ok(Math.abs(s2.distance - 315) < 2, `dist ${s2.distance}`);
  const a = finalizeActivity(s2.draft);
  assert.equal(a.gaps.length, 0);
});

test('auto-pausa aberta antes de fechar o app termina em savedAt', () => {
  const draft = { id: 'x', sport: 'run', start: T0, points: [{ t: T0, lat: 0, lon: 0, alt: null, acc: 5 }],
    pauses: [{ from: T0 + 10000, to: null, kind: 'auto' }], gaps: [], name: '', savedAt: T0 + 40000 };
  const s = createSession({ draft, now: T0 + 40000 + 30000 });
  assert.equal(Math.round(s.movingSeconds(T0 + 70000)), 10);
});
