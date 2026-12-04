import { haversine, stepDistance, trackDistance } from './geo.js';

export function makeSegment({ id, name, sport, points }) {
  return { id, name, sport, points, distance: trackDistance(points) };
}

export function matchSegment(points, segment, tol = 25) {
  const s = segment.points[0], e = segment.points[segment.points.length - 1];
  const cum = [0];
  for (let k = 1; k < points.length; k++) cum.push(cum[k - 1] + stepDistance(points[k - 1], points[k]));
  let best = null;
  for (let i = 0; i < points.length; i++) {
    if (haversine(points[i], s) > tol) continue;
    // usa o ponto mais próximo do início dentro desta passagem
    const di = haversine(points[i], s);
    if (i + 1 < points.length && haversine(points[i + 1], s) < di) continue;
    if (i > 0 && haversine(points[i - 1], s) <= di) continue;
    for (let j = i + 1; j < points.length; j++) {
      const traveled = cum[j] - cum[i];
      if (traveled > 1.3 * segment.distance) break;
      if (traveled < 0.8 * segment.distance || haversine(points[j], e) > tol) continue;
      if (j + 1 < points.length && haversine(points[j + 1], e) < haversine(points[j], e)) continue;
      const time = (points[j].t - points[i].t) / 1000;
      if (!best || time < best.time) best = { time, startIdx: i, endIdx: j };
      break;
    }
  }
  return best;
}

export function segmentLeaderboard(activities, segment) {
  const out = [];
  for (const a of activities) {
    if (segment.sport && a.sport !== segment.sport) continue;
    const m = matchSegment(a.points, segment);
    if (m) out.push({ activityId: a.id, time: m.time, date: a.start });
  }
  return out.sort((x, y) => x.time - y.time);
}

const M_PER_DEG = 111194.93;
function project(p, ref) {
  return { x: (p.lon - ref.lon) * M_PER_DEG * Math.cos((ref.lat * Math.PI) / 180), y: (p.lat - ref.lat) * M_PER_DEG };
}

export function distanceToRoute(p, route) {
  const pts = route.points;
  if (!pts.length) return Infinity;
  if (pts.length === 1) return haversine(p, pts[0]);
  let min = Infinity;
  for (let i = 1; i < pts.length; i++) {
    const a = project(pts[i - 1], p), b = project(pts[i], p);
    const dx = b.x - a.x, dy = b.y - a.y, len2 = dx * dx + dy * dy;
    const t = len2 > 0 ? Math.max(0, Math.min(1, -(a.x * dx + a.y * dy) / len2)) : 0;
    const d = Math.hypot(a.x + t * dx, a.y + t * dy);
    if (d < min) min = d;
  }
  return min;
}

export function ghostPosition(refPoints, elapsedMs) {
  if (!refPoints.length) return null;
  const t = refPoints[0].t + elapsedMs;
  if (t >= refPoints[refPoints.length - 1].t) return { lat: refPoints.at(-1).lat, lon: refPoints.at(-1).lon };
  for (let i = 1; i < refPoints.length; i++) {
    const a = refPoints[i - 1], b = refPoints[i];
    if (t <= b.t) {
      const f = b.t > a.t ? (t - a.t) / (b.t - a.t) : 0;
      return { lat: a.lat + (b.lat - a.lat) * f, lon: a.lon + (b.lon - a.lon) * f };
    }
  }
  return null;
}

export function ghostDelta(current, refPoints) {
  let cum = 0;
  for (let i = 1; i < refPoints.length; i++) {
    const d = stepDistance(refPoints[i - 1], refPoints[i]);
    if (d > 0 && cum + d >= current.distance) {
      const f = d > 0 ? (current.distance - cum) / d : 0;
      const refMs = refPoints[i - 1].t + (refPoints[i].t - refPoints[i - 1].t) * f - refPoints[0].t;
      return (current.elapsedMs - refMs) / 1000;
    }
    cum += d;
  }
  return null;
}
