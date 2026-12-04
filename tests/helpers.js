// trajeto reto para leste no equador, um ponto por segundo, velocidade em m/s
export const M_PER_DEG = 111194.93;
export function straightTrack({ speeds, start = 0, lat = 0, lon0 = 0, alt = null }) {
  const pts = [{ t: start, lat, lon: lon0, alt, acc: 5 }];
  let lon = lon0, t = start;
  for (const v of speeds) {
    t += 1000; lon += v / M_PER_DEG;
    pts.push({ t, lat, lon, alt, acc: 5 });
  }
  return pts;
}
export const repeat = (v, n) => Array(n).fill(v);
