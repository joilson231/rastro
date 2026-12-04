// um intervalo coberto em mais da metade por pausas não é buraco de GPS
function coveredByPause(from, to, pauses) {
  let covered = 0;
  for (const p of pauses) {
    const a = Math.max(p.from, from), b = Math.min(p.to ?? to, to);
    if (b > a) covered += b - a;
  }
  return covered > (to - from) / 2;
}

export function findGaps(points, thresholdMs = 15000, pauses = []) {
  const out = [];
  for (let i = 1; i < points.length; i++) {
    const from = points[i - 1].t, to = points[i].t;
    if (to - from > thresholdMs && !coveredByPause(from, to, pauses)) out.push({ from, to });
  }
  return out;
}

export function fillGaps(points, thresholdMs = 15000, stepMs = 5000, pauses = []) {
  const out = [];
  for (let i = 0; i < points.length; i++) {
    const b = points[i];
    const a = points[i - 1];
    if (a && b.t - a.t > thresholdMs && !coveredByPause(a.t, b.t, pauses)) {
      const span = b.t - a.t;
      for (let t = a.t + stepMs; t < b.t; t += stepMs) {
        const f = (t - a.t) / span;
        out.push({
          t, lat: a.lat + (b.lat - a.lat) * f, lon: a.lon + (b.lon - a.lon) * f,
          alt: a.alt != null && b.alt != null ? a.alt + (b.alt - a.alt) * f : null,
          acc: Math.max(a.acc, b.acc), filled: true,
        });
      }
    }
    out.push(b);
  }
  return out;
}
