/* global L */
export const GREEN = '#39ff14';
// tiles do OpenStreetMap escurecidos via CSS (.leaflet-tile-pane em app.css)
const TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const ATTR = '&copy; OpenStreetMap';

export function createMap(el, { interactive = true, zoomControl = false } = {}) {
  const map = L.map(el, {
    zoomControl, attributionControl: true,
    dragging: interactive, touchZoom: interactive, scrollWheelZoom: interactive,
    doubleClickZoom: interactive, boxZoom: interactive, keyboard: interactive, tap: interactive,
  }).setView([-10.9, -37.07], 13);
  L.tileLayer(TILE_URL, { attribution: ATTR, maxZoom: 19 }).addTo(map);
  map.attributionControl.setPrefix(false);
  return map;
}

export const latlngs = (points) => points.map((p) => [p.lat, p.lon]);

export function drawTrack(map, points, color = GREEN, opts = {}) {
  const line = L.polyline(latlngs(points), { color, weight: 4, opacity: 1, lineJoin: 'round', ...opts }).addTo(map);
  return line;
}

export function startEndMarkers(map, points) {
  if (!points.length) return;
  const a = points[0], b = points[points.length - 1];
  L.circleMarker([a.lat, a.lon], { radius: 6, color: GREEN, weight: 3, fillColor: '#000', fillOpacity: 1 }).addTo(map);
  L.circleMarker([b.lat, b.lon], { radius: 6, color: '#000', weight: 2, fillColor: GREEN, fillOpacity: 1 }).addTo(map);
}

export function fit(map, points, padding = 24) {
  if (points.length > 1) map.fitBounds(L.latLngBounds(latlngs(points)), { padding: [padding, padding] });
  else if (points.length === 1) map.setView([points[0].lat, points[0].lon], 16);
}

// mapa pequeno, não interativo, para miniaturas
export function staticTrackMap(el, points) {
  const map = createMap(el, { interactive: false });
  if (points.length) { drawTrack(map, points); startEndMarkers(map, points); }
  requestAnimationFrame(() => { map.invalidateSize(); fit(map, points); });
  return map;
}
