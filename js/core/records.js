import { stepDistance } from './geo.js';
import { summarize } from './stats.js';

export const RECORD_DEFS = {
  run: [{ key: '1k', m: 1000, label: '1 km' }, { key: '5k', m: 5000, label: '5 km' }, { key: '10k', m: 10000, label: '10 km' }, { key: '21k', m: 21097, label: 'Meia maratona' }],
  ride: [{ key: '10k', m: 10000, label: '10 km' }, { key: '40k', m: 40000, label: '40 km' }],
};

export function getSummary(a) {
  if (!a.summary) a.summary = summarize(a);
  return a.summary;
}

export function bestEffort(points, meters) {
  if (points.length < 2) return null;
  const cum = [0];
  for (let k = 1; k < points.length; k++) cum.push(cum[k - 1] + stepDistance(points[k - 1], points[k]));
  if (cum[cum.length - 1] < meters) return null;
  let best = null, i = 0;
  for (let j = 1; j < points.length; j++) {
    if (cum[j] < meters) continue;
    while (cum[j] - cum[i + 1] >= meters) i++;
    const target = cum[j] - meters;
    const seg = cum[i + 1] - cum[i];
    const f = seg > 0 ? (target - cum[i]) / seg : 0;
    const tStart = points[i].t + (points[i + 1].t - points[i].t) * f;
    const time = (points[j].t - tStart) / 1000;
    if (!best || time < best.time) best = { time, startIdx: i, endIdx: j };
  }
  return best;
}

// melhores tempos de um treino em cada distância de recorde: { '1k': s, ... }
export function computeEfforts(points, sport) {
  const out = {};
  for (const d of RECORD_DEFS[sport] || []) {
    const e = bestEffort(points, d.m);
    if (e) out[d.key] = e.time;
  }
  return out;
}

const effortsOf = (a) => a.efforts || (a.efforts = computeEfforts(a.points || [], a.sport));

export function computeRecords(activities, sport) {
  const efforts = {};
  let longest = null, bestAvgSpeed;
  for (const a of activities) {
    if (a.sport !== sport) continue;
    const s = getSummary(a);
    if (!longest || s.distance > longest.distance) longest = { distance: s.distance, activityId: a.id };
    if (sport === 'ride' && s.distance >= 5000 && (!bestAvgSpeed || s.avgSpeed > bestAvgSpeed.speed)) {
      bestAvgSpeed = { speed: s.avgSpeed, activityId: a.id };
    }
    const ef = effortsOf(a);
    for (const d of RECORD_DEFS[sport]) {
      const t = ef[d.key];
      if (t != null && (!efforts[d.key] || t < efforts[d.key].time)) efforts[d.key] = { time: t, activityId: a.id };
    }
  }
  const out = { efforts, longest };
  if (bestAvgSpeed) out.bestAvgSpeed = bestAvgSpeed;
  return out;
}

// conquistas deste treino: posição (1 a 3) entre todos os treinos do mesmo esporte
export function activityAchievements(activity, all) {
  const same = all.filter((a) => a.sport === activity.sport);
  const out = [];
  const s = getSummary(activity);
  const myEf = effortsOf(activity);
  for (const d of RECORD_DEFS[activity.sport]) {
    const mine = myEf[d.key];
    if (mine == null) continue;
    let rank = 1;
    for (const o of same) {
      if (o.id === activity.id) continue;
      const t = effortsOf(o)[d.key];
      if (t != null && t < mine) rank++;
    }
    if (rank <= 3) out.push({ key: d.key, label: d.label, rank, time: mine });
  }
  if (same.length > 1) {
    const rank = 1 + same.filter((o) => o.id !== activity.id && getSummary(o).distance > s.distance).length;
    if (rank <= 3) out.push({ key: 'longest', label: activity.sport === 'run' ? 'Corrida mais longa' : 'Pedal mais longo', rank });
  }
  return out;
}
