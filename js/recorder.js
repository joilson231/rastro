import { createSession, finalizeActivity } from './core/session.js';
import { haversine } from './core/geo.js';
import { kvSet } from './data/db.js';
import { speak } from './keepawake.js';
import { voiceLine } from './core/voice.js';

export { finalizeActivity };

// ritmo/velocidade atual com base nos últimos ~30 s
function currentSpeed(points) {
  if (points.length < 2) return 0;
  const last = points[points.length - 1];
  let d = 0, i = points.length - 1;
  while (i > 0 && last.t - points[i - 1].t <= 30000) { d += haversine(points[i - 1], points[i]); i--; }
  const dt = (last.t - points[i].t) / 1000;
  if (Date.now() - last.t > 15000) return 0;
  return dt >= 5 ? d / dt : 0;
}

export function createRecorder({ sport, draft, routeId = null, ghostId = null, settings, onUpdate }) {
  const start = Date.now();
  const session = createSession(draft ? { draft } : { sport, start, id: Date.now().toString(36) + Math.random().toString(36).slice(2, 8), routeId, ghostId });
  let watchId = null, tick = null, saver = null;
  let lastAcc = null, lastFixAt = 0, error = null;
  let lastKmMoving = 0;
  const listeners = { update: onUpdate };

  const state = () => {
    const now = Date.now();
    const moving = session.movingSeconds(now);
    return {
      status: session.status,
      autopaused: session.autopaused,
      distance: session.distance,
      moving,
      points: session.draft.points,
      lastPoint: session.lastPoint,
      lastAcc,
      gpsAge: lastFixAt ? now - lastFixAt : Infinity,
      currentSpeed: currentSpeed(session.draft.points),
      avgSpeed: moving > 0 ? session.distance / moving : 0,
      error,
      sport: session.draft.sport,
      draft: session.draft,
    };
  };
  const emit = () => listeners.update?.(state());
  const save = () => { session.draft.savedAt = Date.now(); return kvSet('inProgress', session.draft).catch(() => {}); };

  function onPosition(pos) {
    error = null;
    const c = pos.coords;
    lastAcc = c.accuracy; lastFixAt = Date.now();
    const p = { t: Date.now(), lat: c.latitude, lon: c.longitude, alt: Number.isFinite(c.altitude) ? c.altitude : null, acc: c.accuracy };
    const r = session.addPosition(p);
    if (r.kmCrossed && settings.voice) {
      const moving = session.movingSeconds(Date.now());
      speak(voiceLine(session.draft.sport, r.kmCrossed, moving - lastKmMoving, moving > 0 ? session.distance / moving : 0));
      lastKmMoving = moving;
    }
    emit();
  }
  function onError(e) {
    error = e.code === 1 ? 'denied' : e.code === 3 ? 'timeout' : 'unavailable';
    emit();
  }

  return {
    session,
    setListener(fn) { listeners.update = fn; if (fn) emit(); },
    start() {
      watchId = navigator.geolocation.watchPosition(onPosition, onError, { enableHighAccuracy: true, maximumAge: 0, timeout: 30000 });
      tick = setInterval(emit, 1000);
      saver = setInterval(save, 10000);
      save(); emit();
    },
    pause() { session.pause(Date.now()); save(); emit(); },
    resume() { session.resume(Date.now()); save(); emit(); },
    stop() {
      if (watchId != null) navigator.geolocation.clearWatch(watchId);
      clearInterval(tick); clearInterval(saver);
      watchId = null;
    },
    finish() { this.stop(); return finalizeActivity(session.draft); },
    async discard() { this.stop(); await kvSet('inProgress', undefined); },
    get state() { return state(); },
  };
}
