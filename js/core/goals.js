import { getSummary } from './records.js';

function mondayOf(ms) {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
}

export function weekKey(ms) {
  const d = new Date(ms);
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + 3 - ((d.getDay() + 6) % 7)); // quinta-feira da semana
  const year = d.getFullYear();
  const dayOfYear = Math.round((d - new Date(year, 0, 1, 12)) / 864e5);
  const week = 1 + Math.floor(dayOfYear / 7);
  return `${year}-W${String(week).padStart(2, '0')}`;
}

export function weeklyTotals(activities, sport, weeks = 12, now = Date.now()) {
  const start = mondayOf(now);
  const buckets = [];
  for (let k = weeks - 1; k >= 0; k--) {
    const from = new Date(start); from.setDate(from.getDate() - 7 * k);
    const to = new Date(from); to.setDate(to.getDate() + 7);
    buckets.push({ week: weekKey(from.getTime()), from: from.getTime(), to: to.getTime(), distance: 0, moving: 0, count: 0 });
  }
  for (const a of activities) {
    if (sport && a.sport !== sport) continue;
    const b = buckets.find((x) => a.start >= x.from && a.start < x.to);
    if (!b) continue;
    const s = getSummary(a);
    b.distance += s.distance; b.moving += s.moving; b.count++;
  }
  return buckets.map(({ week, from, distance, moving, count }) => ({ week, from, distance, moving, count }));
}

export function periodRange(period, now = Date.now()) {
  if (period === 'week') {
    const from = mondayOf(now); const to = new Date(from); to.setDate(to.getDate() + 7);
    return { from: from.getTime(), to: to.getTime() };
  }
  const d = new Date(now);
  return { from: new Date(d.getFullYear(), d.getMonth(), 1).getTime(), to: new Date(d.getFullYear(), d.getMonth() + 1, 1).getTime() };
}

export function goalProgress(activities, goal, now = Date.now()) {
  const { from, to } = periodRange(goal.period, now);
  let done = 0;
  for (const a of activities) {
    if (a.sport === goal.sport && a.start >= from && a.start < to) done += getSummary(a).distance;
  }
  return { done, target: goal.meters, ratio: goal.meters > 0 ? done / goal.meters : 0 };
}
