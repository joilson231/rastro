/* global L */
import { h, topbar, promptText, toast } from './dom.js';
import { createMap, latlngs, GREEN } from './map.js';
import { saveRoute, newId, listActivities } from '../data/db.js';
import { trackDistance } from '../core/geo.js';
import { formatKm } from '../core/format.js';

let map = null;

export default {
  async mount(el) {
    const pts = [];
    const distEl = h('span', { class: 'num', style: { fontWeight: 700 } }, '0,00 km');
    const mapEl = h('div', { class: 'map', style: { position: 'fixed', left: 0, right: 0, top: 'calc(var(--top) + 65px)', bottom: 'calc(var(--tabbar) + var(--bottom) + 76px)' } });
    const undo = h('button', { class: 'btn ghost', onclick: () => { pts.pop(); update(); } }, 'Desfazer');
    const save = h('button', { class: 'btn', style: { flex: 1 }, onclick: async () => {
      if (pts.length < 2) { toast('Toque em pelo menos dois pontos no mapa.'); return; }
      const name = await promptText('Nome da rota', 'Minha rota');
      if (!name) return;
      await saveRoute({ id: newId(), name, points: pts.slice(), distance: trackDistance(pts) });
      toast('Rota salva');
      location.hash = '#/mapas';
    } }, 'Salvar rota');
    el.replaceChildren(
      topbar('Nova rota', { back: () => { location.hash = '#/mapas'; }, right: distEl }),
      mapEl,
      h('div', { style: { position: 'fixed', left: 0, right: 0, bottom: 'calc(var(--tabbar) + var(--bottom))', padding: '12px 16px', display: 'flex', gap: '10px', background: '#000' } }, undo, save));

    map?.remove();
    map = createMap(mapEl, { interactive: true });
    const line = L.polyline([], { color: GREEN, weight: 5 }).addTo(map);
    const dots = L.layerGroup().addTo(map);
    function update() {
      line.setLatLngs(latlngs(pts));
      dots.clearLayers();
      pts.forEach((p, i) => L.circleMarker([p.lat, p.lon], { radius: i === 0 || i === pts.length - 1 ? 6 : 3, color: GREEN, fillColor: '#000', fillOpacity: 1, weight: 2 }).addTo(dots));
      distEl.textContent = `${formatKm(trackDistance(pts))} km`;
      undo.disabled = !pts.length;
    }
    map.on('click', (e) => { pts.push({ lat: e.latlng.lat, lon: e.latlng.lng }); update(); });
    update();
    requestAnimationFrame(() => map.invalidateSize());
    toast('Toque no mapa para marcar o caminho.');

    const last = (await listActivities())[0];
    if (last?.thumb?.length) map.setView([last.thumb[0].lat, last.thumb[0].lon], 15);
    else navigator.geolocation?.getCurrentPosition((p) => map.setView([p.coords.latitude, p.coords.longitude], 15), () => {}, { maximumAge: 60000, timeout: 10000 });
  },
  unmount() { map?.remove(); map = null; },
};
