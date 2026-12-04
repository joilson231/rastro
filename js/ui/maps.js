/* global L */
import { h, svg, ICONS, SPORT, modal, toast } from './dom.js';
import { createMap, latlngs, fit, GREEN } from './map.js';
import { listActivities, listRoutes, listSegments, deleteRoute, deleteSegment, forEachFullActivity } from '../data/db.js';
import { matchSegment } from '../core/segments.js';
import { formatKm, formatDuration } from '../core/format.js';

let map = null;
let mode = 'heat', filter = 'all';

export default {
  async mount(el) {
    const [acts, routes, segs] = await Promise.all([listActivities(), listRoutes(), listSegments()]);
    const mapEl = h('div', { class: 'map-full map' });
    const topEl = h('div', { class: 'map-overlay', style: { position: 'fixed', top: 'calc(var(--top) + 10px)' } });
    const sheet = h('div', { class: 'map-overlay', style: { position: 'fixed', bottom: 'calc(var(--tabbar) + var(--bottom) + 12px)', maxHeight: '42vh', overflow: 'auto' } });
    el.replaceChildren(mapEl, topEl, sheet);

    map?.remove();
    map = createMap(mapEl, { interactive: true, zoomControl: false });
    const renderer = L.canvas({ padding: 0.5 });
    const layer = L.layerGroup().addTo(map);

    const segBtn = (value, label, current, set) => h('button', { class: current === value ? 'on' : '', onclick: () => { set(value); draw(); } }, label);

    function draw() {
      layer.clearLayers();
      topEl.replaceChildren(h('div', { class: 'seg', style: { background: 'rgba(28,28,28,.95)' } },
        segBtn('heat', 'Mapa de calor', mode, (v) => { mode = v; }),
        segBtn('routes', 'Rotas', mode, (v) => { mode = v; }),
        segBtn('segments', 'Segmentos', mode, (v) => { mode = v; })));
      sheet.replaceChildren();
      if (mode === 'heat') drawHeat();
      else if (mode === 'routes') drawRoutes();
      else drawSegments();
    }

    function drawHeat() {
      const list = acts.filter((a) => filter === 'all' || a.sport === filter);
      const all = [];
      for (const a of list) {
        const pts = a.thumb || [];
        L.polyline(latlngs(pts), { renderer, color: GREEN, weight: 3, opacity: 0.18, interactive: false }).addTo(layer);
        all.push(...pts);
      }
      if (all.length) fit(map, all);
      sheet.replaceChildren(h('div', { class: 'card', style: { background: 'rgba(18,18,18,.95)' } },
        h('div', { class: 'seg', style: { marginBottom: '10px' } },
          segBtn('all', 'Todos', filter, (v) => { filter = v; }),
          segBtn('run', 'Corrida', filter, (v) => { filter = v; }),
          segBtn('ride', 'Pedal', filter, (v) => { filter = v; })),
        h('div', { class: 'muted', style: { fontSize: '14px' } }, list.length
          ? `${list.length} treino(s). Quanto mais forte o verde, mais vezes você passou por ali.`
          : 'Seus treinos vão aparecer aqui depois que você gravar.')));
    }

    function drawRoutes() {
      const rows = routes.map((r) => h('div', { class: 'row' },
        h('button', { style: { textAlign: 'left', flex: 1 }, onclick: () => show(r.points) },
          h('div', { style: { fontWeight: 600 } }, r.name), h('div', { class: 'muted num', style: { fontSize: '13px' } }, `${formatKm(r.distance)} km`)),
        h('button', { class: 'icon-btn', 'aria-label': `Apagar ${r.name}`, onclick: async () => {
          if (await modal({ title: `Apagar a rota "${r.name}"?`, actions: [{ label: 'Apagar', value: true, kind: 'danger' }, { label: 'Cancelar', value: false, kind: 'ghost' }] })) {
            await deleteRoute(r.id); routes.splice(routes.indexOf(r), 1); toast('Rota apagada'); draw();
          }
        } }, '×')));
      for (const r of routes) L.polyline(latlngs(r.points), { color: GREEN, weight: 4, opacity: 0.9, dashArray: '2 8' }).addTo(layer);
      const pts = routes.flatMap((r) => r.points);
      if (pts.length) fit(map, pts);
      sheet.replaceChildren(h('div', { class: 'card', style: { background: 'rgba(18,18,18,.95)' } },
        h('div', { class: 'row', style: { marginBottom: '6px' } }, h('span', { class: 'h2', style: { margin: 0 } }, 'Suas rotas'),
          h('a', { class: 'btn', href: '#/rota/nova', style: { minHeight: '38px', textDecoration: 'none', fontSize: '14px' } }, svg(ICONS.plus), 'Nova rota')),
        rows.length ? h('div', { class: 'list' }, rows)
          : h('p', { class: 'muted', style: { fontSize: '14px', margin: 0 } }, 'Desenhe um caminho no mapa antes de sair. Durante o treino, o app avisa quando você sair dele.')));
    }

    // melhores tempos por segmento: lê cada trajeto uma vez só e guarda o resultado
    let segStats = null;
    async function loadSegStats() {
      const stats = new Map(segs.map((s) => [s.id, { best: null, count: 0 }]));
      const sports = new Set(segs.map((s) => s.sport));
      await forEachFullActivity(acts.filter((a) => sports.has(a.sport)), (a) => {
        for (const s of segs) {
          if (s.sport !== a.sport) continue;
          const m = matchSegment(a.points, s);
          if (!m) continue;
          const st = stats.get(s.id); st.count++;
          if (st.best == null || m.time < st.best) st.best = m.time;
        }
      });
      segStats = stats;
      if (mode === 'segments') draw();
    }

    function drawSegments() {
      if (!segStats && segs.length) loadSegStats();
      const rows = segs.map((s) => {
        const st = segStats?.get(s.id);
        const info = !segStats ? 'calculando…' : st.count ? `melhor ${formatDuration(st.best)} em ${st.count} tentativa(s)` : 'sem tentativas';
        return h('div', { class: 'row' },
          h('button', { style: { textAlign: 'left', flex: 1 }, onclick: () => show(s.points) },
            h('div', { style: { fontWeight: 600 } }, s.name),
            h('div', { class: 'muted num', style: { fontSize: '13px' } },
              `${SPORT[s.sport].label} · ${formatKm(s.distance)} km · ${info}`)),
          h('button', { class: 'icon-btn', 'aria-label': `Apagar ${s.name}`, onclick: async () => {
            if (await modal({ title: `Apagar o segmento "${s.name}"?`, actions: [{ label: 'Apagar', value: true, kind: 'danger' }, { label: 'Cancelar', value: false, kind: 'ghost' }] })) {
              await deleteSegment(s.id); segs.splice(segs.indexOf(s), 1); segStats?.delete(s.id); toast('Segmento apagado'); draw();
            }
          } }, '×'));
      });
      for (const s of segs) L.polyline(latlngs(s.points), { color: GREEN, weight: 6, opacity: 0.9 }).addTo(layer);
      const pts = segs.flatMap((s) => s.points);
      if (pts.length) fit(map, pts);
      sheet.replaceChildren(h('div', { class: 'card', style: { background: 'rgba(18,18,18,.95)' } },
        h('div', { class: 'h2' }, 'Seus segmentos'),
        rows.length ? h('div', { class: 'list' }, rows)
          : h('p', { class: 'muted', style: { fontSize: '14px', margin: 0 } }, 'Abra um treino, toque em ··· e escolha "Criar segmento neste trajeto". Depois, toda vez que passar por ali, o app compara seus tempos.')));
    }

    function show(points) { fit(map, points, 60); }

    requestAnimationFrame(() => map.invalidateSize());
    if (!acts.length && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition((p) => map.setView([p.coords.latitude, p.coords.longitude], 14), () => {}, { maximumAge: 60000, timeout: 10000 });
    }
    draw();
  },
  unmount() { map?.remove(); map = null; },
};
