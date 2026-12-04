import { h, svg, ICONS, SPORT, topbar, formatDate, stat, modal, promptText, toast, download } from './dom.js';
import { createMap, drawTrack, startEndMarkers, fit } from './map.js';
import { lineChart } from './charts.js';
import { getActivity, saveActivity, deleteActivity, listActivities, listSegments, forEachFullActivity } from '../data/db.js';
import { getSummary, activityAchievements } from '../core/records.js';
import { splits, paceZones, seriesForChart } from '../core/stats.js';
import { matchSegment } from '../core/segments.js';
import { toGPX } from '../core/gpx.js';
import { formatDuration, formatKm, formatPace, formatSpeed } from '../core/format.js';

let map = null;

function section(title, ...content) {
  return h('div', { class: 'section' }, h('div', { class: 'card' }, h('div', { class: 'h2' }, title), ...content));
}

function splitsTable(a) {
  const isRun = a.sport === 'run';
  const sp = splits(a.points, isRun ? 1000 : 5000);
  if (!sp.length) return null;
  const speeds = sp.map((x) => x.distance / x.time);
  const max = Math.max(...speeds);
  const bestIdx = speeds.indexOf(max);
  return section(isRun ? 'Parciais por km' : 'Parciais a cada 5 km',
    h('table', { class: 'splits' },
      h('thead', {}, h('tr', {}, h('th', {}, 'Km'), h('th', {}, isRun ? 'Ritmo' : 'Vel.'), h('th', {}), h('th', {}, 'Alt.'))),
      h('tbody', {}, sp.map((x, i) => h('tr', { class: i === bestIdx && sp.length > 1 ? 'best' : '' },
        h('td', { class: 'num' }, x.distance < (isRun ? 1000 : 5000) - 1 ? formatKm(x.distance) : String(isRun ? x.index : x.index * 5)),
        h('td', { class: 'num' }, isRun ? formatPace(x.pace) : formatSpeed(speeds[i])),
        h('td', { class: 'barcell' }, h('div', { class: 'bar' }, h('i', { style: { width: `${(speeds[i] / max) * 100}%` } }))),
        h('td', { class: 'num muted' }, x.elevDelta == null ? '–' : `${x.elevDelta > 0 ? '+' : ''}${Math.round(x.elevDelta)} m`))))));
}

function zonesBlock(a) {
  const z = paceZones(a.points, a.sport);
  const total = z.reduce((s, x) => s + x.seconds, 0);
  if (!total) return null;
  return section(a.sport === 'run' ? 'Zonas de ritmo' : 'Zonas de velocidade',
    z.map((x) => h('div', { class: 'zone' },
      h('span', {}, x.label),
      h('div', { class: 'bar' }, h('i', { style: { width: `${(x.seconds / total) * 100}%`, opacity: String(0.45 + 0.55 * (x.seconds / total)) } })),
      h('span', { class: 'num muted', style: { textAlign: 'right' } }, `${Math.round((x.seconds / total) * 100)}%`))),
    h('p', { class: 'muted', style: { fontSize: '12px', margin: '8px 0 0' } }, a.sport === 'run'
      ? 'Z1 acima de 7:00/km · Z2 6:00–7:00 · Z3 5:00–6:00 · Z4 4:15–5:00 · Z5 abaixo de 4:15'
      : 'Z1 até 15 km/h · Z2 15–22 · Z3 22–28 · Z4 28–35 · Z5 acima de 35'));
}

function charts(a) {
  const { dist, speed, alt } = seriesForChart(a.points);
  const isRun = a.sport === 'run';
  const km = (m) => `${formatKm(m)} km`;
  const speedBox = h('div'), altBox = h('div');
  const y = isRun ? speed.map((v) => (v > 0.5 ? 1000 / v : null)) : speed;
  lineChart(speedBox, { x: dist, y, invert: isRun, yFormat: isRun ? (v) => `${formatPace(v)}/km` : (v) => `${formatSpeed(v)} km/h`, xFormat: km, xLabel: 'distância' });
  const hasAlt = alt.filter((v) => v != null).length > 5;
  if (hasAlt) lineChart(altBox, { x: dist, y: alt, color: '#9a9a9a', yFormat: (v) => `${Math.round(v)} m`, xFormat: km, xLabel: 'distância' });
  return [section(isRun ? 'Ritmo' : 'Velocidade', speedBox), hasAlt ? section('Altimetria', altBox) : null];
}

async function achievementsBlock(a, all) {
  const ach = activityAchievements(a, all);
  const segs = (await listSegments()).filter((s) => s.sport === a.sport);
  const segRows = [];
  const mine = segs.map((s) => ({ s, m: matchSegment(a.points, s) })).filter((x) => x.m);
  if (mine.length) {
    const others = mine.map(() => []);
    await forEachFullActivity(all.filter((o) => o.sport === a.sport && o.id !== a.id), (o) => {
      mine.forEach(({ s }, i) => { const m = matchSegment(o.points, s); if (m) others[i].push(m.time); });
    });
    mine.forEach(({ s, m }, i) => {
      const rank = 1 + others[i].filter((t) => t < m.time).length;
      segRows.push(h('div', { class: 'row' },
        h('span', {}, s.name, h('span', { class: 'muted', style: { fontSize: '13px' } }, ` · ${rank}º de ${others[i].length + 1}`)),
        h('span', { class: 'num' }, formatDuration(m.time))));
    });
  }
  if (!ach.length && !segRows.length) return null;
  const medal = (r) => (r === 1 ? 'Recorde pessoal' : `${r}º melhor`);
  return section('Conquistas',
    h('div', { class: 'list' },
      ach.map((x) => h('div', { class: 'row' },
        h('span', { class: 'row', style: { gap: '8px', justifyContent: 'flex-start', color: x.rank === 1 ? 'var(--green)' : 'inherit' } }, svg(ICONS.trophy), `${medal(x.rank)}: ${x.label}`),
        h('span', { class: 'num muted' }, x.time ? formatDuration(x.time) : ''))),
      segRows.length ? h('div', { class: 'muted', style: { fontSize: '13px', paddingBottom: '4px' } }, 'Segmentos') : null,
      segRows));
}

async function menu(a, rerender) {
  const choice = await modal({
    title: a.name,
    actions: [
      { label: 'Compartilhar imagem', value: 'share' },
      { label: 'Renomear', value: 'rename', kind: 'ghost' },
      { label: 'Exportar GPX', value: 'gpx', kind: 'ghost' },
      { label: 'Criar segmento neste trajeto', value: 'segment', kind: 'ghost' },
      { label: 'Apagar treino', value: 'delete', kind: 'danger' },
    ],
  });
  if (choice === 'share') location.hash = `#/compartilhar/${a.id}`;
  else if (choice === 'rename') {
    const name = await promptText('Renomear treino', a.name);
    if (name) { a.name = name; await saveActivity(a); rerender(); toast('Nome salvo'); }
  } else if (choice === 'gpx') {
    download(`${a.name.replace(/[^\wÀ-ú -]/g, '')}.gpx`, toGPX(a), 'application/gpx+xml');
  } else if (choice === 'segment') {
    location.hash = `#/segmento/novo/${a.id}`;
  } else if (choice === 'delete') {
    const ok = await modal({ title: 'Apagar este treino?', body: 'Não dá para desfazer.', actions: [{ label: 'Apagar', value: true, kind: 'danger' }, { label: 'Cancelar', value: false, kind: 'ghost' }] });
    if (ok) { await deleteActivity(a.id); toast('Treino apagado'); location.hash = '#/inicio'; }
  }
}

async function render(el, id) {
  const a = await getActivity(id);
  if (!a) { el.replaceChildren(topbar('Treino', { back: () => { location.hash = '#/inicio'; } }), h('div', { class: 'empty' }, h('h2', {}, 'Treino não encontrado'))); return; }
  const all = await listActivities();
  const s = getSummary(a);
  const isRun = a.sport === 'run';
  const mapEl = h('div', { class: 'map', style: { height: '300px' } });
  const rerender = () => render(el, id);

  el.replaceChildren(...[
    topbar(SPORT[a.sport].label, { back: () => { location.hash = '#/inicio'; }, right: h('button', { class: 'icon-btn', 'aria-label': 'Opções', onclick: () => menu(a, rerender) }, svg(ICONS.more)) }),
    mapEl,
    h('div', { class: 'section' },
      h('div', { class: 'meta muted', style: { fontSize: '13px' } }, formatDate(a.start)),
      h('h2', { style: { margin: '4px 0 0', fontSize: '24px', letterSpacing: '-0.02em' } }, a.name),
      h('a', { class: 'btn block', href: `#/compartilhar/${a.id}`, style: { marginTop: '14px', textDecoration: 'none' } }, 'Compartilhar no Instagram')),
    h('div', { class: 'stats big', style: { paddingBottom: '18px' } },
      stat('Distância', formatKm(s.distance), 'km'),
      isRun ? stat('Ritmo médio', formatPace(s.avgPace), '/km') : stat('Vel. média', formatSpeed(s.avgSpeed), 'km/h'),
      stat('Tempo', formatDuration(s.moving)),
      stat('Altimetria', String(Math.round(s.elevGain)), 'm'),
      stat('Tempo total', formatDuration(s.elapsed)),
      isRun ? stat('Melhor ritmo', formatPace(s.maxSpeed > 0 ? 1000 / s.maxSpeed : Infinity), '/km') : stat('Vel. máxima', formatSpeed(s.maxSpeed), 'km/h')),
    a.gaps?.length ? h('div', { class: 'section' }, h('div', { class: 'card', style: { borderLeft: '3px solid var(--warn)' } },
      h('div', { style: { fontWeight: 700, marginBottom: '4px' } }, 'O GPS parou em alguns trechos'),
      h('div', { class: 'muted', style: { fontSize: '14px' } },
        `${a.gaps.length} trecho(s), ${formatDuration(a.gaps.reduce((t, g) => t + (g.to - g.from), 0) / 1000)} no total. Foram ligados em linha reta no mapa.`))) : null,
    await achievementsBlock(a, all),
    ...charts(a),
    splitsTable(a),
    zonesBlock(a),
  ].filter(Boolean));

  map?.remove();
  map = createMap(mapEl, { interactive: true });
  drawTrack(map, a.points);
  startEndMarkers(map, a.points);
  requestAnimationFrame(() => { map.invalidateSize(); fit(map, a.points); });
}

export default {
  mount(el, [id]) { return render(el, id); },
  unmount() { map?.remove(); map = null; },
};
