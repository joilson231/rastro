const R = 6371000;
const rad = (d) => (d * Math.PI) / 180;

export function haversine(a, b) {
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

// distância entre pontos consecutivos; um ponto com seg=true começa um trecho novo (após pausa)
export function stepDistance(a, b) {
  return b.seg ? 0 : haversine(a, b);
}

export function trackDistance(points) {
  let d = 0;
  for (let i = 1; i < points.length; i++) d += stepDistance(points[i - 1], points[i]);
  return d;
}

// versão leve do trajeto (miniaturas e mapa de calor)
export function simplifyTrack(points, minDist = 15, max = 400) {
  if (!points.length) return [];
  let pts = [points[0]];
  for (const p of points) if (haversine(pts[pts.length - 1], p) >= minDist) pts.push(p);
  if (pts.length > max - 1) {
    const step = pts.length / (max - 1);
    pts = Array.from({ length: max - 1 }, (_, i) => pts[Math.floor(i * step)]);
  }
  const last = points[points.length - 1];
  if (pts[pts.length - 1] !== last) pts.push(last);
  return pts.map((p) => ({ lat: p.lat, lon: p.lon }));
}

const MAX_SPEED = { run: 12, ride: 25 };
export const MAX_ACCURACY = 30;

export function acceptPoint(prev, p, sport) {
  if (!(p.acc <= MAX_ACCURACY)) return false;
  if (!prev) return true;
  const dt = (p.t - prev.t) / 1000;
  if (dt <= 0) return false;
  return haversine(prev, p) / dt <= (MAX_SPEED[sport] ?? MAX_SPEED.ride);
}

export function smoothAltitudes(points, win = 5) {
  const alts = points.map((p) => p.alt).filter((a) => a != null && Number.isFinite(a));
  const half = Math.floor(win / 2);
  return alts.map((_, i) => {
    let s = 0, n = 0;
    for (let j = Math.max(0, i - half); j <= Math.min(alts.length - 1, i + half); j++) { s += alts[j]; n++; }
    return s / n;
  });
}

export function elevationGain(points) {
  const sm = smoothAltitudes(points);
  if (sm.length < 2) return 0;
  let gain = 0, ref = sm[0];
  for (const a of sm) {
    if (a - ref >= 1) { gain += a - ref; ref = a; }
    else if (ref - a >= 1) ref = a;
  }
  return gain;
}
