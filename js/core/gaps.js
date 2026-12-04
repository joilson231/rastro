export function findGaps(points, thresholdMs = 15000) {
  const out = [];
  for (let i = 1; i < points.length; i++) {
    if (points[i].t - points[i - 1].t > thresholdMs) out.push({ from: points[i - 1].t, to: points[i].t });
  }
  return out;
}

export function fillGaps(points, thresholdMs = 15000, stepMs = 5000) {
  const out = [];
  for (let i = 0; i < points.length; i++) {
    const b = points[i];
    if (i > 0 && b.t - points[i - 1].t > thresholdMs) {
      const a = points[i - 1], span = b.t - a.t;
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
