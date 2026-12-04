const pad = (n) => String(n).padStart(2, '0');

export function formatDuration(s) {
  s = Math.max(0, Math.round(Number.isFinite(s) ? s : 0));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return h > 0 ? `${h}:${pad(m)}:${pad(sec)}` : `${m}:${pad(sec)}`;
}

export function formatPace(sPerKm) {
  if (!Number.isFinite(sPerKm) || sPerKm <= 0 || sPerKm > 5999) return '--:--';
  const s = Math.round(sPerKm);
  return `${Math.floor(s / 60)}:${pad(s % 60)}`;
}

export function formatKm(m) {
  return ((Number.isFinite(m) ? m : 0) / 1000).toFixed(2).replace('.', ',');
}

export function formatSpeed(mps) {
  return ((Number.isFinite(mps) ? mps : 0) * 3.6).toFixed(1).replace('.', ',');
}
