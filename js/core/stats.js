import { stepDistance, trackDistance, elevationGain } from './geo.js';

function cumulative(points) {
  const cum = [0];
  for (let i = 1; i < points.length; i++) cum.push(cum[i - 1] + stepDistance(points[i - 1], points[i]));
  return cum;
}

function pausedSeconds(pauses = [], from, to) {
  let s = 0;
  for (const p of pauses) {
    const a = Math.max(p.from, from), b = Math.min(p.to ?? to, to);
    if (b > a) s += (b - a) / 1000;
  }
  return s;
}

export function summarize(activity) {
  const pts = activity.points || [];
  const distance = trackDistance(pts);
  const elapsed = pts.length > 1 ? (pts[pts.length - 1].t - pts[0].t) / 1000 : 0;
  const moving = Math.max(0, elapsed - (pts.length > 1 ? pausedSeconds(activity.pauses, pts[0].t, pts[pts.length - 1].t) : 0));
  const avgSpeed = moving > 0 ? distance / moving : 0;
  const avgPace = distance > 0 && moving > 0 ? moving / (distance / 1000) : Infinity;
  let maxSpeed = 0;
  const sp = seriesForChart(pts).speed;
  for (const v of sp) if (v > maxSpeed) maxSpeed = v;
  return { distance, elapsed, moving, avgPace, avgSpeed, maxSpeed, elevGain: elevationGain(pts) };
}

function interpAt(points, cum, target) {
  // índice i tal que cum[i] <= target <= cum[i+1]; retorna tempo e altitude interpolados
  let i = 0;
  while (i < cum.length - 2 && cum[i + 1] < target) i++;
  const seg = cum[i + 1] - cum[i];
  const f = seg > 0 ? (target - cum[i]) / seg : 0;
  const a = points[i], b = points[i + 1];
  const alt = a.alt != null && b.alt != null ? a.alt + (b.alt - a.alt) * f : (a.alt ?? b.alt ?? null);
  return { t: a.t + (b.t - a.t) * f, alt };
}

export function splits(points, every = 1000) {
  if (points.length < 2) return [];
  const cum = cumulative(points);
  const total = cum[cum.length - 1];
  const out = [];
  let prev = { t: points[0].t, alt: points[0].alt }, prevD = 0;
  for (let k = 1; prevD < total; k++) {
    const target = Math.min(k * every, total);
    const dist = target - prevD;
    if (dist < 100 && target === total) break;
    const cur = interpAt(points, cum, target);
    const time = (cur.t - prev.t) / 1000;
    out.push({
      index: k, distance: dist, time,
      pace: time / (dist / 1000),
      elevDelta: cur.alt != null && prev.alt != null ? cur.alt - prev.alt : null,
    });
    prev = cur; prevD = target;
  }
  return out;
}

const RUN_ZONES = [ // limites em s/km
  { label: 'Z1 Leve', min: 420, max: Infinity },
  { label: 'Z2 Moderado', min: 360, max: 420 },
  { label: 'Z3 Ritmo', min: 300, max: 360 },
  { label: 'Z4 Limiar', min: 255, max: 300 },
  { label: 'Z5 Forte', min: 0, max: 255 },
];
const RIDE_ZONES = [ // limites em km/h
  { label: 'Z1 Leve', min: 0, max: 15 },
  { label: 'Z2 Moderado', min: 15, max: 22 },
  { label: 'Z3 Ritmo', min: 22, max: 28 },
  { label: 'Z4 Limiar', min: 28, max: 35 },
  { label: 'Z5 Forte', min: 35, max: Infinity },
];
export const ZONES = { run: RUN_ZONES, ride: RIDE_ZONES };

export function paceZones(points, sport) {
  const zones = ZONES[sport].map((z) => ({ label: z.label, seconds: 0 }));
  for (let i = 1; i < points.length; i++) {
    const dt = (points[i].t - points[i - 1].t) / 1000;
    if (dt <= 0 || dt > 30 || points[i].seg) continue;
    const v = stepDistance(points[i - 1], points[i]) / dt;
    if (v < 0.3) continue; // parado
    const x = sport === 'run' ? 1000 / v : v * 3.6;
    const idx = ZONES[sport].findIndex((z) => x >= z.min && x < z.max);
    if (idx >= 0) zones[idx].seconds += dt;
  }
  return zones;
}

export function seriesForChart(points) {
  const dist = points.length ? cumulative(points) : [];
  const raw = points.map((p, i) => {
    if (i === 0) return 0;
    const dt = (p.t - points[i - 1].t) / 1000;
    return dt > 0 && !p.seg ? (dist[i] - dist[i - 1]) / dt : 0;
  });
  if (raw.length > 1) raw[0] = raw[1];
  const speed = raw.map((_, i) => {
    let s = 0, n = 0;
    for (let j = Math.max(0, i - 2); j <= Math.min(raw.length - 1, i + 2); j++) { s += raw[j]; n++; }
    return s / n;
  });
  return { dist, speed, alt: points.map((p) => p.alt ?? null) };
}
