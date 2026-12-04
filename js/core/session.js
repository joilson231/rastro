import { acceptPoint, haversine, trackDistance } from './geo.js';
import { createAutoPause, AUTOPAUSE } from './autopause.js';
import { findGaps, fillGaps } from './gaps.js';

const SPORT_NAME = { run: 'Corrida', ride: 'Pedal' };

export function defaultName(sport, start) {
  const h = new Date(start).getHours();
  const period = h < 5 ? 'da madrugada' : h < 12 ? 'da manhã' : h < 18 ? 'da tarde' : 'da noite';
  return `${SPORT_NAME[sport] || 'Treino'} ${period}`;
}

const openPause = (draft) => draft.pauses.find((p) => p.to == null);

export function createSession({ sport, start, id, draft: existing, routeId = null, ghostId = null, now = Date.now() }) {
  const draft = existing || { id, sport, start, points: [], pauses: [], gaps: [], name: '', routeId, ghostId };
  let distance = trackDistance(draft.points);
  let last = draft.points[draft.points.length - 1] || null;
  let autopause = createAutoPause(AUTOPAUSE[draft.sport]);
  const op = openPause(draft);
  let status = op && op.kind === 'manual' ? 'paused' : 'recording';
  // retomando um rascunho: o tempo com o app fechado não conta como movimento
  if (existing && draft.savedAt && now > draft.savedAt && status !== 'paused') {
    if (op) op.to = Math.max(op.from, draft.savedAt);
    draft.pauses.push({ from: draft.savedAt, to: now, kind: 'closed' });
    last = null;
  } else if (op && op.kind !== 'manual') op.to = op.from;

  return {
    draft,
    get distance() { return distance; },
    get status() { return status; },
    get autopaused() { const o = openPause(draft); return !!o && o.kind === 'auto'; },
    get lastPoint() { return last; },

    addPosition(p) {
      if (status === 'paused') return { accepted: false, autopaused: false };
      if (!acceptPoint(last, p, draft.sport)) return { accepted: false, autopaused: this.autopaused };
      const st = autopause.update(p);
      const open = openPause(draft);
      if (st === 'paused') {
        if (!open) draft.pauses.push({ from: p.t, to: null, kind: 'auto' });
        return { accepted: false, autopaused: true };
      }
      if (open && open.kind === 'auto') open.to = p.t;
      const before = distance;
      if (last) distance += haversine(last, p);
      else if (draft.points.length) p = { ...p, seg: true }; // primeiro ponto após pausa: trecho novo
      draft.points.push(p);
      last = p;
      const km = Math.floor(distance / 1000);
      return { accepted: true, autopaused: false, kmCrossed: km > Math.floor(before / 1000) ? km : null };
    },

    pause(t) {
      if (status === 'paused') return;
      const open = openPause(draft);
      if (open) open.to = t;
      draft.pauses.push({ from: t, to: null, kind: 'manual' });
      status = 'paused';
    },

    resume(t) {
      const open = openPause(draft);
      if (open) open.to = t;
      status = 'recording';
      last = null;
      autopause = createAutoPause(AUTOPAUSE[draft.sport]);
    },

    movingSeconds(now) {
      let paused = 0;
      for (const p of draft.pauses) paused += Math.max(0, (p.to ?? now) - p.from);
      return Math.max(0, (now - draft.start - paused) / 1000);
    },
  };
}

export function finalizeActivity(draft, now = Date.now()) {
  const points = draft.points.slice();
  const end = points.length ? points[points.length - 1].t : now;
  const pauses = draft.pauses.map((p) => ({ ...p, to: p.to ?? Math.max(p.from, end) }));
  const gaps = findGaps(points, 15000, pauses);
  return {
    id: draft.id,
    sport: draft.sport,
    start: draft.start,
    points: fillGaps(points, 15000, 5000, pauses),
    pauses,
    gaps,
    name: draft.name || defaultName(draft.sport, draft.start),
    routeId: draft.routeId || null,
    ghostId: draft.ghostId || null,
  };
}
