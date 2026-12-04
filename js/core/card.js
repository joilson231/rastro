// Geometria da imagem de compartilhamento (sem DOM, testável)

// projeta o trajeto (norte para cima) dentro de box, mantendo proporção e centralizando
export function fitRoute(points, box, pad = 60) {
  if (!points.length) return [];
  const lat0 = points.reduce((s, p) => s + p.lat, 0) / points.length;
  const k = Math.cos((lat0 * Math.PI) / 180);
  const raw = points.map((p) => ({ x: p.lon * k, y: -p.lat }));
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const r of raw) { minX = Math.min(minX, r.x); maxX = Math.max(maxX, r.x); minY = Math.min(minY, r.y); maxY = Math.max(maxY, r.y); }
  const w = maxX - minX, h = maxY - minY;
  const aw = box.w - 2 * pad, ah = box.h - 2 * pad;
  const s = w > 0 || h > 0 ? Math.min(w > 0 ? aw / w : Infinity, h > 0 ? ah / h : Infinity) : 0;
  const cx = box.x + box.w / 2, cy = box.y + box.h / 2;
  const mx = (minX + maxX) / 2, my = (minY + maxY) / 2;
  return raw.map((r) => ({ x: cx + (r.x - mx) * s, y: cy + (r.y - my) * s }));
}

// índice da figurinha (centro x,y; tamanho w,h) sob o ponto, a de cima primeiro; -1 se nenhuma
export function hitSticker(stickers, x, y) {
  for (let i = stickers.length - 1; i >= 0; i--) {
    const s = stickers[i];
    if (Math.abs(x - s.x) <= s.w / 2 && Math.abs(y - s.y) <= s.h / 2) return i;
  }
  return -1;
}
