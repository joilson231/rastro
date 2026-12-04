import { h } from './dom.js';

const NS = 'http://www.w3.org/2000/svg';
const s = (tag, attrs) => { const el = document.createElementNS(NS, tag); for (const k in attrs) el.setAttribute(k, attrs[k]); return el; };

function downsample(x, y, max = 300) {
  if (x.length <= max) return { x, y };
  const step = x.length / max, ox = [], oy = [];
  for (let i = 0; i < max; i++) {
    const a = Math.floor(i * step), b = Math.max(a + 1, Math.floor((i + 1) * step));
    let sum = 0, n = 0;
    for (let j = a; j < b && j < y.length; j++) if (y[j] != null && Number.isFinite(y[j])) { sum += y[j]; n++; }
    ox.push(x[a]); oy.push(n ? sum / n : null);
  }
  return { x: ox, y: oy };
}

// gráfico de linha com área; toque/arraste mostra o valor
export function lineChart(container, { x, y, color = '#39ff14', yFormat = String, xFormat = String, invert = false, xLabel = '' }) {
  const d = downsample(x, y);
  const vals = d.y.filter((v) => v != null && Number.isFinite(v));
  if (vals.length < 2) { container.replaceChildren(h('p', { class: 'muted' }, 'Sem dados suficientes.')); return; }
  // corta extremos (picos de GPS) para a escala
  const sorted = [...vals].sort((a, b) => a - b);
  let lo = sorted[Math.floor(sorted.length * 0.02)], hi = sorted[Math.ceil(sorted.length * 0.98) - 1];
  if (hi - lo < 1e-6) { lo -= 1; hi += 1; }
  const pad = (hi - lo) * 0.08; lo -= pad; hi += pad;
  const W = 340, H = 140, x0 = d.x[0], x1 = d.x[d.x.length - 1] || 1;
  const px = (v) => ((v - x0) / (x1 - x0 || 1)) * W;
  const py = (v) => { const c = Math.max(lo, Math.min(hi, v)); const f = (c - lo) / (hi - lo); return invert ? f * H : H - f * H; };

  let line = '', started = false;
  d.x.forEach((xv, i) => {
    const yv = d.y[i];
    if (yv == null || !Number.isFinite(yv)) { started = false; return; }
    line += `${started ? 'L' : 'M'}${px(xv).toFixed(1)},${py(yv).toFixed(1)}`; started = true;
  });
  const firstX = px(d.x[d.y.findIndex((v) => v != null)]);
  const lastIdx = d.y.length - 1 - [...d.y].reverse().findIndex((v) => v != null);
  const area = `${line}L${px(d.x[lastIdx]).toFixed(1)},${H}L${firstX.toFixed(1)},${H}Z`;

  const svgEl = s('svg', { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'none', role: 'img' });
  const gid = `g${Math.random().toString(36).slice(2, 7)}`;
  const defs = s('defs', {});
  const grad = s('linearGradient', { id: gid, x1: 0, y1: 0, x2: 0, y2: 1 });
  grad.append(s('stop', { offset: '0', 'stop-color': color, 'stop-opacity': '0.35' }), s('stop', { offset: '1', 'stop-color': color, 'stop-opacity': '0' }));
  defs.append(grad);
  const mid = s('line', { x1: 0, x2: W, y1: H / 2, y2: H / 2, stroke: '#262626', 'stroke-width': 1, 'vector-effect': 'non-scaling-stroke' });
  const cursor = s('line', { x1: 0, x2: 0, y1: 0, y2: H, stroke: '#f5f5f5', 'stroke-width': 1, 'vector-effect': 'non-scaling-stroke', visibility: 'hidden' });
  svgEl.append(defs, mid, s('path', { d: area, fill: `url(#${gid})` }),
    s('path', { d: line, fill: 'none', stroke: color, 'stroke-width': 2, 'vector-effect': 'non-scaling-stroke', 'stroke-linejoin': 'round' }), cursor);

  const tip = h('div', { class: 'tip hidden' });
  const box = h('div', { class: 'chart' }, svgEl, tip);
  const show = (clientX) => {
    const r = box.getBoundingClientRect();
    const f = Math.max(0, Math.min(1, (clientX - r.left) / r.width));
    const i = Math.round(f * (d.x.length - 1));
    let j = i; while (j > 0 && d.y[j] == null) j--;
    if (d.y[j] == null) return;
    cursor.setAttribute('x1', px(d.x[j])); cursor.setAttribute('x2', px(d.x[j])); cursor.setAttribute('visibility', 'visible');
    tip.classList.remove('hidden');
    tip.style.left = `${(px(d.x[j]) / W) * 100}%`;
    tip.textContent = `${yFormat(d.y[j])} · ${xFormat(d.x[j])}`;
  };
  const hide = () => { cursor.setAttribute('visibility', 'hidden'); tip.classList.add('hidden'); };
  box.addEventListener('touchstart', (e) => show(e.touches[0].clientX), { passive: true });
  box.addEventListener('touchmove', (e) => show(e.touches[0].clientX), { passive: true });
  box.addEventListener('touchend', hide);
  box.addEventListener('mousemove', (e) => show(e.clientX));
  box.addEventListener('mouseleave', hide);

  container.replaceChildren(box, h('div', { class: 'chart-legend' },
    h('span', {}, `${yFormat(invert ? hi : lo)} – ${yFormat(invert ? lo : hi)}`), h('span', {}, xLabel)));
}

// barras verticais simples (ex.: semanas)
export function barChart(container, { labels, values, format = String, highlightLast = true }) {
  const max = Math.max(...values, 0) || 1;
  const W = 340, H = 120, n = values.length, gap = 6, bw = (W - gap * (n - 1)) / n;
  const svgEl = s('svg', { viewBox: `0 0 ${W} ${H + 18}`, role: 'img' });
  values.forEach((v, i) => {
    const bh = v > 0 ? Math.max(3, (v / max) * H) : 2;
    const last = highlightLast && i === n - 1;
    svgEl.append(s('rect', { x: i * (bw + gap), y: H - bh, width: bw, height: bh, rx: 3, fill: v > 0 ? (last ? '#39ff14' : '#2a8f12') : '#262626' }));
    if (i % 3 === n % 3 - 1 || i === n - 1 || n <= 6) {
      const t = s('text', { x: i * (bw + gap) + bw / 2, y: H + 14, 'text-anchor': 'middle', fill: '#8e8e8e', 'font-size': 10 });
      t.textContent = labels[i]; svgEl.append(t);
    }
  });
  const tip = h('div', { class: 'muted', style: { fontSize: '13px', minHeight: '18px', marginTop: '4px' } }, `Esta semana: ${format(values[n - 1] || 0)}`);
  svgEl.addEventListener('click', (e) => {
    const r = svgEl.getBoundingClientRect();
    const i = Math.min(n - 1, Math.max(0, Math.floor(((e.clientX - r.left) / r.width) * n)));
    tip.textContent = `${labels[i]}: ${format(values[i])}`;
  });
  container.replaceChildren(svgEl, tip);
}
