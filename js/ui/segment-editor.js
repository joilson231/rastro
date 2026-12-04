/* global L */
import { h, topbar, promptText, toast } from './dom.js';
import { createMap, drawTrack, latlngs, fit, GREEN } from './map.js';
import { getActivity, saveSegment, newId } from '../data/db.js';
import { haversine } from '../core/geo.js';
import { makeSegment } from '../core/segments.js';
import { formatKm } from '../core/format.js';

let map = null;

// reduz para um ponto a cada ~10 m
function simplify(points) {
  const out = [points[0]];
  for (const p of points) if (haversine(out[out.length - 1], p) >= 10) out.push(p);
  if (out[out.length - 1] !== points[points.length - 1]) out.push(points[points.length - 1]);
  return out.map((p) => ({ lat: p.lat, lon: p.lon }));
}

export default {
  async mount(el, [id]) {
    const a = await getActivity(id);
    if (!a) { location.hash = '#/inicio'; return; }
    const pts = a.points.filter((p) => !p.filled);
    let startIdx = null, endIdx = null;
    const hint = h('div', { class: 'card', style: { background: 'rgba(18,18,18,.95)' } });
    const mapEl = h('div', { class: 'map-full map', style: { top: 'calc(var(--top) + 65px)' } });
    el.replaceChildren(topbar('Novo segmento', { back: () => { location.hash = `#/treino/${id}`; } }), mapEl,
      h('div', { class: 'map-overlay', style: { bottom: 'calc(var(--tabbar) + var(--bottom) + 12px)', position: 'fixed' } }, hint));

    map?.remove();
    map = createMap(mapEl, { interactive: true });
    drawTrack(map, pts, '#5a5a5a');
    const sel = L.polyline([], { color: GREEN, weight: 7 }).addTo(map);
    const marks = L.layerGroup().addTo(map);
    requestAnimationFrame(() => { map.invalidateSize(); fit(map, pts); });

    const nearest = (ll, from = 0) => {
      let best = -1, bd = Infinity;
      for (let i = from; i < pts.length; i++) {
        const d = haversine(pts[i], { lat: ll.lat, lon: ll.lng });
        if (d < bd) { bd = d; best = i; }
      }
      return bd < 80 ? best : -1;
    };

    function update() {
      marks.clearLayers();
      if (startIdx != null) L.circleMarker([pts[startIdx].lat, pts[startIdx].lon], { radius: 8, color: GREEN, fillColor: '#000', fillOpacity: 1, weight: 3 }).addTo(marks);
      if (endIdx != null) {
        L.circleMarker([pts[endIdx].lat, pts[endIdx].lon], { radius: 8, color: '#000', fillColor: GREEN, fillOpacity: 1, weight: 2 }).addTo(marks);
        const slice = pts.slice(startIdx, endIdx + 1);
        sel.setLatLngs(latlngs(slice));
        const seg = makeSegment({ id: '', name: '', sport: a.sport, points: simplify(slice) });
        hint.replaceChildren(
          h('div', { style: { fontWeight: 700, marginBottom: '8px' } }, `Segmento de ${formatKm(seg.distance)} km`),
          h('div', { style: { display: 'flex', gap: '10px' } },
            h('button', { class: 'btn ghost', onclick: reset }, 'Refazer'),
            h('button', { class: 'btn', style: { flex: 1 }, onclick: async () => {
              if (seg.distance < 100) { toast('O segmento precisa ter pelo menos 100 m.'); return; }
              const name = await promptText('Nome do segmento', 'Subida');
              if (!name) return;
              await saveSegment({ ...seg, id: newId(), name });
              toast('Segmento salvo');
              location.hash = `#/treino/${id}`;
            } }, 'Salvar segmento')));
        return;
      }
      sel.setLatLngs([]);
      hint.replaceChildren(h('div', {}, startIdx == null ? 'Toque no trajeto onde o segmento começa.' : 'Agora toque onde ele termina.'));
    }
    function reset() { startIdx = null; endIdx = null; update(); }

    map.on('click', (e) => {
      if (endIdx != null) return;
      if (startIdx == null) {
        const i = nearest(e.latlng);
        if (i < 0) { toast('Toque mais perto da linha do trajeto.'); return; }
        startIdx = i;
      } else {
        const i = nearest(e.latlng, startIdx + 1);
        if (i < 0) { toast('Toque mais perto da linha, depois do início.'); return; }
        endIdx = i;
      }
      update();
    });
    update();
  },
  unmount() { map?.remove(); map = null; },
};
